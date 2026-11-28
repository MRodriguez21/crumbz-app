import type { ReportCreateInput } from '@crumbz/shared';
import { useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';

import { useSession } from '@/features/auth/auth-provider';
import { signOutFromGoogle } from '@/features/auth/google';
import { clearQueueForUser } from '@/features/posts/queue';
import { profileKeys } from '@/features/profile/queries';
import { socialKeys, type FeedItem } from '@/features/social/queries';
import { supabase } from '@/lib/supabase';

export const safetyKeys = {
  blocks: (userId: string | undefined) => ['safety', 'blocks', userId] as const,
};

export type BlockedProfile = {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
};

export type BlockedUser = {
  blocked_id: string;
  created_at: string;
  profile: BlockedProfile;
};

/** Users blocked by the signed-in account, newest first. */
export function useBlockedUsers() {
  const { session } = useSession();
  const userId = session?.user.id;

  return useQuery({
    queryKey: safetyKeys.blocks(userId),
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<BlockedUser[]> => {
      const { data, error } = await supabase
        .from('blocks')
        .select(
          `
          blocked_id,
          created_at,
          profile:profiles!blocks_blocked_id_fkey(id, username, display_name, avatar_path)
        `,
        )
        .eq('blocker_id', userId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? [])
        .map((row) => row as unknown as { blocked_id: string; created_at: string; profile: BlockedProfile | null })
        .filter((row): row is BlockedUser => row.profile !== null);
    },
  });
}

/** True when the signed-in user has blocked `targetUserId`. */
export function useIsUserBlocked(targetUserId: string | undefined) {
  const { data } = useBlockedUsers();
  return !!targetUserId && (data ?? []).some((b) => b.blocked_id === targetUserId);
}

/**
 * Optimistic block / unblock. Blocking also removes follows in both directions via the
 * `blocks_cleanup_follows` DB trigger and immediately strips that user from cached feeds.
 */
export function useToggleBlockUser() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      targetUserId,
      currentlyBlocked,
    }: {
      targetUserId: string;
      targetProfile?: BlockedProfile;
      currentlyBlocked: boolean;
    }) => {
      if (!userId) throw new Error('Inicia sesión para gestionar bloqueos.');
      if (currentlyBlocked) {
        const { error } = await supabase
          .from('blocks')
          .delete()
          .eq('blocker_id', userId)
          .eq('blocked_id', targetUserId);
        if (error) throw new Error('No pudimos desbloquear esta cuenta.');
        return { blocked: false };
      } else {
        const { error } = await supabase
          .from('blocks')
          .insert({ blocker_id: userId, blocked_id: targetUserId });
        if (error && error.code !== '23505') {
          throw new Error('No pudimos bloquear esta cuenta.');
        }
        return { blocked: true };
      }
    },
    onMutate: async ({ targetUserId, targetProfile, currentlyBlocked }) => {
      await queryClient.cancelQueries({ queryKey: safetyKeys.blocks(userId) });
      await queryClient.cancelQueries({ queryKey: socialKeys.feed(userId) });

      const prevBlocks = queryClient.getQueryData<BlockedUser[]>(safetyKeys.blocks(userId));
      if (prevBlocks) {
        if (currentlyBlocked) {
          queryClient.setQueryData<BlockedUser[]>(
            safetyKeys.blocks(userId),
            prevBlocks.filter((b) => b.blocked_id !== targetUserId),
          );
        } else if (targetProfile && !prevBlocks.some((b) => b.blocked_id === targetUserId)) {
          queryClient.setQueryData<BlockedUser[]>(safetyKeys.blocks(userId), [
            {
              blocked_id: targetUserId,
              created_at: new Date().toISOString(),
              profile: targetProfile,
            },
            ...prevBlocks,
          ]);
        }
      }

      const prevFeed = queryClient.getQueryData<InfiniteData<FeedItem[]>>(socialKeys.feed(userId));
      if (!currentlyBlocked && prevFeed) {
        queryClient.setQueryData<InfiniteData<FeedItem[]>>(socialKeys.feed(userId), {
          ...prevFeed,
          pages: prevFeed.pages.map((page) =>
            page.filter((item) => item.author_id !== targetUserId),
          ),
        });
      }

      return { prevBlocks, prevFeed };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prevBlocks) {
        queryClient.setQueryData(safetyKeys.blocks(userId), ctx.prevBlocks);
      }
      if (ctx?.prevFeed) {
        queryClient.setQueryData(socialKeys.feed(userId), ctx.prevFeed);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: safetyKeys.blocks(userId) });
      void queryClient.invalidateQueries({ queryKey: socialKeys.feed(userId) });
      void queryClient.invalidateQueries({ queryKey: ['social', 'profile'] });
      void queryClient.invalidateQueries({ queryKey: ['social', 'search'] });
      void queryClient.invalidateQueries({ queryKey: ['social', 'follows'] });
      void queryClient.invalidateQueries({ queryKey: ['places', 'summary'] });
      void queryClient.invalidateQueries({ queryKey: profileKeys.me(userId) });
    },
  });
}

/** Submits a content report into `public.reports`, mapping DB anti-spam errors to friendly copy. */
export function useCreateReport() {
  const { session } = useSession();
  const userId = session?.user.id;

  return useMutation({
    mutationFn: async (input: ReportCreateInput) => {
      if (!userId) throw new Error('Inicia sesión para enviar un reporte.');
      const { error } = await supabase.from('reports').insert({
        reporter_id: userId,
        target_type: input.targetType,
        target_id: input.targetId,
        reason: input.reason,
      });
      if (error) {
        if (error.code === '23505' || error.message.includes('report_already_open')) {
          throw new Error('Ya enviaste un reporte sobre esto. Lo estamos revisando.');
        }
        if (error.message.includes('report_rate_limit')) {
          throw new Error('Enviaste demasiados reportes hoy. Intenta mañana.');
        }
        throw new Error('No pudimos enviar tu reporte. Revisa tu conexión e intenta de nuevo.');
      }
    },
  });
}

/**
 * Permanently deletes the signed-in user via the `delete-account` Edge Function,
 * then clears local publish drafts, signs out locally and wipes cached queries.
 */
export function useDeleteAccount() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error('No hay una sesión activa.');
      const { data, error } = await supabase.functions.invoke<{ deleted?: boolean; error?: string }>(
        'delete-account',
        { body: { confirm: true } },
      );
      if (error || !data?.deleted) {
        throw new Error(
          'No pudimos eliminar tu cuenta en este momento. Revisa tu conexión e intenta de nuevo.',
        );
      }

      // Server account is gone; clean local phone state without blocking sign-out.
      await clearQueueForUser(userId).catch(() => undefined);
      await signOutFromGoogle().catch(() => undefined);
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      queryClient.clear();
    },
  });
}
