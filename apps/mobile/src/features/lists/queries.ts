import {
  moveItemInOrder,
  type ListWriteInput,
  type PlaceKind,
  type ServiceMode,
} from '@crumbz/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth/auth-provider';
import { track } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

export const listKeys = {
  saves: (userId: string | undefined) => ['lists', 'saves', userId] as const,
  mine: (userId: string | undefined) => ['lists', 'mine', userId] as const,
  detail: (listId: string) => ['lists', 'detail', listId] as const,
};

export type ListPlaceInfo = {
  id: string;
  slug: string;
  name: string;
  kind: PlaceKind;
  service_modes: ServiceMode[];
  area: { name: string } | null;
};

export type SavedPlaceItem = {
  place_id: string;
  created_at: string;
  place: ListPlaceInfo | null;
};

const PLACE_INFO_SELECT = `
  id, slug, name, kind, service_modes,
  area:areas!places_area_id_fkey(name)
`;

/** The signed-in user's private "Quiero ir" list, newest first. */
export function useSavedPlaces() {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: listKeys.saves(userId),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('saves')
        .select(`place_id, created_at, place:places(${PLACE_INFO_SELECT})`)
        .eq('user_id', userId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as SavedPlaceItem[];
    },
  });
}

export function useIsPlaceSaved(placeId: string | undefined): boolean {
  const { data: saves } = useSavedPlaces();
  if (!placeId || !saves) return false;
  return saves.some((s) => s.place_id === placeId);
}

export function useToggleSavePlace() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (place: {
      id: string;
      currentlySaved: boolean;
      placeInfo?: ListPlaceInfo;
    }) => {
      if (!userId) throw new Error('Inicia sesión para guardar lugares.');

      if (place.currentlySaved) {
        const { error } = await supabase
          .from('saves')
          .delete()
          .eq('user_id', userId)
          .eq('place_id', place.id);
        if (error) throw new Error('No pudimos actualizar «Quiero ir». Inténtalo de nuevo.');
        return { saved: false };
      } else {
        const { error } = await supabase
          .from('saves')
          .insert({ user_id: userId, place_id: place.id });
        if (error && error.code !== '23505') {
          throw new Error('No pudimos guardar el lugar en «Quiero ir». Inténtalo de nuevo.');
        }
        return { saved: true };
      }
    },
    onMutate: async (place) => {
      if (!userId) return;
      await queryClient.cancelQueries({ queryKey: listKeys.saves(userId) });
      const previous = queryClient.getQueryData<SavedPlaceItem[]>(listKeys.saves(userId));
      if (previous) {
        const next = place.currentlySaved
          ? previous.filter((s) => s.place_id !== place.id)
          : [
              {
                place_id: place.id,
                created_at: new Date().toISOString(),
                place: place.placeInfo ?? null,
              },
              ...previous.filter((s) => s.place_id !== place.id),
            ];
        queryClient.setQueryData<SavedPlaceItem[]>(listKeys.saves(userId), next);
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (userId && ctx?.previous) {
        queryClient.setQueryData(listKeys.saves(userId), ctx.previous);
      }
    },
    onSettled: () => {
      if (userId) void queryClient.invalidateQueries({ queryKey: listKeys.saves(userId) });
    },
  });
}

export type MyListSummary = {
  id: string;
  title: string;
  kind: 'places' | 'dishes';
  tag_id: number | null;
  is_ranked: boolean;
  is_public: boolean;
  created_at: string;
  updated_at: string;
  tag: { name: string; slug: string } | null;
  items: { id: string; place_id: string | null }[];
};

/** The signed-in user's personal place lists, most recently updated first. */
export function useMyLists() {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: listKeys.mine(userId),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lists')
        .select(
          `
          id, title, kind, tag_id, is_ranked, is_public, created_at, updated_at,
          tag:tags(name, slug),
          items:list_items(id, place_id)
        `,
        )
        .eq('user_id', userId!)
        .eq('kind', 'places')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as MyListSummary[];
    },
  });
}

export type ListItemRow = {
  id: string;
  list_id: string;
  place_id: string | null;
  position: number;
  note: string | null;
  created_at: string;
  place: ListPlaceInfo | null;
};

export type ListDetail = {
  id: string;
  user_id: string;
  title: string;
  kind: 'places' | 'dishes';
  tag_id: number | null;
  is_ranked: boolean;
  is_public: boolean;
  updated_at: string;
  tag: { name: string; slug: string } | null;
  items: ListItemRow[];
};

export function useListDetail(listId: string | undefined) {
  return useQuery({
    queryKey: listKeys.detail(listId ?? ''),
    enabled: !!listId,
    queryFn: async () => {
      const { data: list, error: listError } = await supabase
        .from('lists')
        .select(
          `
          id, user_id, title, kind, tag_id, is_ranked, is_public, updated_at,
          tag:tags(name, slug)
        `,
        )
        .eq('id', listId!)
        .maybeSingle();
      if (listError) throw listError;
      if (!list) return null;

      const { data: items, error: itemsError } = await supabase
        .from('list_items')
        .select(
          `
          id, list_id, place_id, position, note, created_at,
          place:places(${PLACE_INFO_SELECT})
        `,
        )
        .eq('list_id', listId!)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true });
      if (itemsError) throw itemsError;

      return {
        ...(list as unknown as Omit<ListDetail, 'items'>),
        items: (items ?? []) as unknown as ListItemRow[],
      } satisfies ListDetail;
    },
  });
}

export function useCreateList() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: ListWriteInput & { initialPlaceId?: string }) => {
      if (!userId) throw new Error('Inicia sesión para crear una lista.');
      const { data, error } = await supabase
        .from('lists')
        .insert({
          user_id: userId,
          title: input.title,
          kind: 'places',
          tag_id: input.tagId,
          is_ranked: input.isRanked,
          is_public: input.isPublic,
        })
        .select('id')
        .single();
      if (error) {
        if (error.message?.includes('list_limit_reached')) {
          throw new Error('Alcanzaste el límite de 50 listas.');
        }
        throw new Error('No pudimos crear la lista. Inténtalo de nuevo.');
      }

      if (input.initialPlaceId) {
        await supabase.rpc('add_place_to_list', {
          p_list_id: data.id,
          p_place_id: input.initialPlaceId,
        });
      }
      track('list_created', {
        list_id: data.id,
        is_ranked: input.isRanked,
        is_public: input.isPublic,
        place_id: input.initialPlaceId,
      });
      return data;
    },
    onSuccess: () => {
      if (userId) void queryClient.invalidateQueries({ queryKey: listKeys.mine(userId) });
    },
  });
}

export function useUpdateList(listId: string) {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: ListWriteInput) => {
      const { error } = await supabase
        .from('lists')
        .update({
          title: input.title,
          tag_id: input.tagId,
          is_ranked: input.isRanked,
          is_public: input.isPublic,
        })
        .eq('id', listId);
      if (error) throw new Error('No pudimos guardar los cambios. Inténtalo de nuevo.');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listKeys.detail(listId) });
      if (userId) void queryClient.invalidateQueries({ queryKey: listKeys.mine(userId) });
    },
  });
}

export function useDeleteList() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (listId: string) => {
      const { error } = await supabase.from('lists').delete().eq('id', listId);
      if (error) throw new Error('No pudimos eliminar la lista. Inténtalo de nuevo.');
    },
    onSuccess: (_data, listId) => {
      queryClient.removeQueries({ queryKey: listKeys.detail(listId) });
      if (userId) void queryClient.invalidateQueries({ queryKey: listKeys.mine(userId) });
    },
  });
}

export function useTogglePlaceInList() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      listId,
      placeId,
      currentlyInList,
    }: {
      listId: string;
      placeId: string;
      currentlyInList: boolean;
    }) => {
      if (currentlyInList) {
        const { error } = await supabase
          .from('list_items')
          .delete()
          .eq('list_id', listId)
          .eq('place_id', placeId);
        if (error) throw new Error('No pudimos quitar el lugar de la lista.');
        return { added: false };
      } else {
        const { error } = await supabase.rpc('add_place_to_list', {
          p_list_id: listId,
          p_place_id: placeId,
        });
        if (error) {
          if (error.message?.includes('list_items_limit_reached')) {
            throw new Error('Esta lista ya tiene el máximo de 100 lugares.');
          }
          throw new Error('No pudimos agregar el lugar a la lista.');
        }
        return { added: true };
      }
    },
    onSuccess: (_data, { listId }) => {
      void queryClient.invalidateQueries({ queryKey: listKeys.detail(listId) });
      if (userId) void queryClient.invalidateQueries({ queryKey: listKeys.mine(userId) });
    },
  });
}

export function useRemoveListItem(listId: string) {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (itemId: string) => {
      const { error } = await supabase.from('list_items').delete().eq('id', itemId);
      if (error) throw new Error('No pudimos quitar el lugar de la lista.');
    },
    onMutate: async (itemId) => {
      await queryClient.cancelQueries({ queryKey: listKeys.detail(listId) });
      const previous = queryClient.getQueryData<ListDetail | null>(listKeys.detail(listId));
      if (previous) {
        queryClient.setQueryData<ListDetail>(listKeys.detail(listId), {
          ...previous,
          items: previous.items.filter((i) => i.id !== itemId),
        });
      }
      return { previous };
    },
    onError: (_err, _itemId, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(listKeys.detail(listId), ctx.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: listKeys.detail(listId) });
      if (userId) void queryClient.invalidateQueries({ queryKey: listKeys.mine(userId) });
    },
  });
}

export function useMoveListItem(listId: string) {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      itemId,
      prevId,
      nextId,
    }: {
      itemId: string;
      toIndex: number;
      prevId: string | null;
      nextId: string | null;
    }) => {
      const { error } = await supabase.rpc('move_list_item', {
        p_item_id: itemId,
        p_prev_id: prevId ?? undefined,
        p_next_id: nextId ?? undefined,
      });
      if (error) throw new Error('No pudimos cambiar el orden. Inténtalo de nuevo.');
    },
    onMutate: async ({ itemId, toIndex }) => {
      await queryClient.cancelQueries({ queryKey: listKeys.detail(listId) });
      const previous = queryClient.getQueryData<ListDetail | null>(listKeys.detail(listId));
      if (previous) {
        const moved = moveItemInOrder(previous.items, itemId, toIndex);
        if (moved.moved) {
          queryClient.setQueryData<ListDetail>(listKeys.detail(listId), {
            ...previous,
            items: moved.items,
          });
        }
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(listKeys.detail(listId), ctx.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: listKeys.detail(listId) });
      if (userId) void queryClient.invalidateQueries({ queryKey: listKeys.mine(userId) });
    },
  });
}
