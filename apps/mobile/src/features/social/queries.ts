import type { PaymentMethod, PlaceKind, ServiceMode } from '@crumbz/shared';
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import { useSession } from '@/features/auth/auth-provider';
import { profileKeys } from '@/features/profile/queries';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { track } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

const FEED_PAGE_SIZE = 20;

export const socialKeys = {
  feed: (userId: string | undefined) => ['social', 'feed', userId] as const,
  postDetail: (postId: string) => ['social', 'post', postId] as const,
  publicProfile: (username: string) => ['social', 'profile', username.toLowerCase()] as const,
  searchPeople: (q: string) => ['social', 'search', q] as const,
  follows: (userId: string, kind: 'followers' | 'following') =>
    ['social', 'follows', userId, kind] as const,
};

export type FeedItem = {
  id: string;
  rating: number;
  mode: ServiceMode;
  spend_per_person_usd: number | null;
  visited_on: string;
  body: string | null;
  likes_count: number;
  liked_by_me: boolean;
  created_at: string;
  author_id: string;
  author_username: string;
  author_display_name: string;
  author_avatar_path: string | null;
  place_id: string;
  place_slug: string;
  place_name: string;
  place_area_name: string | null;
  photos: { id: string; path: string }[];
  dishes: { id: string; name: string; recommended: boolean }[];
};

type FeedCursor = { createdAt: string; id: string } | undefined;

/** Keyset-paginated following feed (followed users + own visits, excluding blocked users). */
export function useFeedPosts() {
  const { session } = useSession();
  const userId = session?.user.id;

  return useInfiniteQuery<FeedItem[], Error, InfiniteData<FeedItem[]>, ReturnType<typeof socialKeys.feed>, FeedCursor>({
    queryKey: socialKeys.feed(userId),
    enabled: !!userId,
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => {
      if (lastPage.length < FEED_PAGE_SIZE) return undefined;
      const last = lastPage[lastPage.length - 1];
      return last ? { createdAt: last.created_at, id: last.id } : undefined;
    },
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('feed_posts', {
        p_before_created_at: pageParam?.createdAt,
        p_before_id: pageParam?.id,
        p_limit: FEED_PAGE_SIZE,
      });
      if (error) throw error;
      return (data ?? []) as unknown as FeedItem[];
    },
  });
}

export type PostDetail = {
  id: string;
  rating: number;
  mode: ServiceMode;
  spend: number | null;
  visited_on: string;
  body: string | null;
  payment_methods: PaymentMethod[];
  has_parking: boolean | null;
  likes_count: number;
  liked_by_me: boolean;
  created_at: string;
  author: {
    id: string;
    username: string;
    display_name: string;
    avatar_path: string | null;
  };
  place: {
    id: string;
    slug: string;
    name: string;
    kind: PlaceKind;
    service_modes: ServiceMode[];
    area_name: string | null;
  };
  photos: { id: string; path: string; position: number }[];
  dishes: { id: string; name: string; recommended: boolean }[];
};

export function usePostDetail(postId: string | undefined) {
  return useQuery({
    queryKey: socialKeys.postDetail(postId ?? ''),
    enabled: !!postId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('post_detail', { p_post_id: postId! });
      if (error) throw error;
      return (data ?? null) as unknown as PostDetail | null;
    },
  });
}

export type PersonSummary = {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  bio: string | null;
  posts_count: number;
  followers_count: number;
  is_following: boolean;
};

/** Search profiles by username or name; when empty, suggests active users to follow. */
export function useSearchProfiles(input: string) {
  const normalized = input.trim().replace(/\s+/g, ' ');
  const q = useDebouncedValue(normalized, 300);

  return useQuery({
    queryKey: socialKeys.searchPeople(q),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('search_profiles', {
        q,
        max_results: 30,
      });
      if (error) throw error;
      return (data ?? []) as unknown as PersonSummary[];
    },
  });
}

export type PublicProfileData = {
  profile: {
    id: string;
    username: string;
    display_name: string;
    avatar_path: string | null;
    bio: string | null;
    posts_count: number;
    followers_count: number;
    following_count: number;
    city: { name: string } | null;
  };
  isFollowing: boolean;
  lists: {
    id: string;
    title: string;
    is_ranked: boolean;
    tag: { name: string } | null;
    items: { id: string }[];
  }[];
  visits: {
    id: string;
    rating: number;
    mode: ServiceMode;
    spend_per_person_usd: number | null;
    visited_on: string;
    body: string | null;
    place: { name: string; slug: string } | null;
    photos: { storage_path: string; position: number }[];
  }[];
};

/** Public profile with follow status, public lists and recent visits. */
export function usePublicProfile(username: string | undefined) {
  const { session } = useSession();
  const myId = session?.user.id;

  return useQuery({
    queryKey: socialKeys.publicProfile(username ?? ''),
    enabled: !!username,
    queryFn: async (): Promise<PublicProfileData | null> => {
      const { data: profile, error: profileErr } = await supabase
        .from('profiles')
        .select(
          `
          id, username, display_name, avatar_path, bio,
          posts_count, followers_count, following_count,
          city:cities(name)
        `,
        )
        .eq('username', username!.trim().toLowerCase())
        .maybeSingle();
      if (profileErr) throw profileErr;
      if (!profile) return null;

      const [followRes, listsRes, visitsRes] = await Promise.all([
        myId && myId !== profile.id
          ? supabase
              .from('follows')
              .select('follower_id')
              .eq('follower_id', myId)
              .eq('following_id', profile.id)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        supabase
          .from('lists')
          .select('id, title, is_ranked, tag:tags(name), items:list_items(id)')
          .eq('user_id', profile.id)
          .eq('kind', 'places')
          .eq('is_public', true)
          .order('updated_at', { ascending: false })
          .limit(20),
        supabase
          .from('posts')
          .select(
            `
            id, rating, mode, spend_per_person_usd, visited_on, body,
            place:places(name, slug),
            photos:post_photos(storage_path, position)
          `,
          )
          .eq('user_id', profile.id)
          .order('visited_on', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

      if (followRes.error) throw followRes.error;
      if (listsRes.error) throw listsRes.error;
      if (visitsRes.error) throw visitsRes.error;

      return {
        profile: profile as unknown as PublicProfileData['profile'],
        isFollowing: !!followRes.data,
        lists: (listsRes.data ?? []) as unknown as PublicProfileData['lists'],
        visits: (visitsRes.data ?? []) as unknown as PublicProfileData['visits'],
      };
    },
  });
}

/** Followers or following list for a profile, including whether the signed-in user follows each. */
export function useFollowList(userId: string | undefined, kind: 'followers' | 'following') {
  const { session } = useSession();
  const myId = session?.user.id;

  return useQuery({
    queryKey: socialKeys.follows(userId ?? '', kind),
    enabled: !!userId,
    queryFn: async (): Promise<PersonSummary[]> => {
      const profileSelect = 'id, username, display_name, avatar_path, bio, posts_count, followers_count';
      const { data, error } =
        kind === 'followers'
          ? await supabase
              .from('follows')
              .select(`person:profiles!follows_follower_id_fkey(${profileSelect})`)
              .eq('following_id', userId!)
              .order('created_at', { ascending: false })
              .limit(100)
          : await supabase
              .from('follows')
              .select(`person:profiles!follows_following_id_fkey(${profileSelect})`)
              .eq('follower_id', userId!)
              .order('created_at', { ascending: false })
              .limit(100);
      if (error) throw error;

      const people = (data ?? [])
        .map((row) => (row as unknown as { person: Omit<PersonSummary, 'is_following'> | null }).person)
        .filter(Boolean) as Omit<PersonSummary, 'is_following'>[];

      if (!myId || people.length === 0) {
        return people.map((p) => ({ ...p, is_following: false }));
      }

      const ids = people.map((p) => p.id);
      const [myFollowsRes, myBlocksRes] = await Promise.all([
        supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', myId)
          .in('following_id', ids),
        supabase
          .from('blocks')
          .select('blocked_id')
          .eq('blocker_id', myId)
          .in('blocked_id', ids),
      ]);
      if (myFollowsRes.error) throw myFollowsRes.error;
      if (myBlocksRes.error) throw myBlocksRes.error;

      const followingSet = new Set((myFollowsRes.data ?? []).map((f) => f.following_id));
      const blockedSet = new Set((myBlocksRes.data ?? []).map((b) => b.blocked_id));
      return people
        .filter((p) => !blockedSet.has(p.id))
        .map((p) => ({ ...p, is_following: followingSet.has(p.id) }));
    },
  });
}

/** Optimistic like / unlike for a visit, updating feed and post detail caches immediately. */
export function useToggleLikePost() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ postId, currentlyLiked }: { postId: string; currentlyLiked: boolean }) => {
      if (!userId) throw new Error('Inicia sesión para dar me gusta.');
      if (currentlyLiked) {
        const { error } = await supabase
          .from('post_likes')
          .delete()
          .eq('user_id', userId)
          .eq('post_id', postId);
        if (error) throw new Error('No pudimos quitar tu me gusta.');
        return { liked: false };
      } else {
        const { error } = await supabase
          .from('post_likes')
          .insert({ user_id: userId, post_id: postId });
        if (error && error.code !== '23505') {
          throw new Error('No pudimos guardar tu me gusta.');
        }
        return { liked: true };
      }
    },
    onMutate: async ({ postId, currentlyLiked }) => {
      const delta = currentlyLiked ? -1 : 1;
      const nextLiked = !currentlyLiked;

      await queryClient.cancelQueries({ queryKey: socialKeys.feed(userId) });
      await queryClient.cancelQueries({ queryKey: socialKeys.postDetail(postId) });

      const prevFeed = queryClient.getQueryData<InfiniteData<FeedItem[]>>(socialKeys.feed(userId));
      if (prevFeed) {
        queryClient.setQueryData<InfiniteData<FeedItem[]>>(socialKeys.feed(userId), {
          ...prevFeed,
          pages: prevFeed.pages.map((page) =>
            page.map((item) =>
              item.id === postId
                ? {
                    ...item,
                    liked_by_me: nextLiked,
                    likes_count: Math.max(0, item.likes_count + delta),
                  }
                : item,
            ),
          ),
        });
      }

      const prevDetail = queryClient.getQueryData<PostDetail | null>(socialKeys.postDetail(postId));
      if (prevDetail) {
        queryClient.setQueryData<PostDetail>(socialKeys.postDetail(postId), {
          ...prevDetail,
          liked_by_me: nextLiked,
          likes_count: Math.max(0, prevDetail.likes_count + delta),
        });
      }

      return { prevFeed, prevDetail };
    },
    onError: (_err, { postId }, ctx) => {
      if (ctx?.prevFeed) {
        queryClient.setQueryData(socialKeys.feed(userId), ctx.prevFeed);
      }
      if (ctx?.prevDetail) {
        queryClient.setQueryData(socialKeys.postDetail(postId), ctx.prevDetail);
      }
    },
    onSettled: (_data, _err, { postId }) => {
      void queryClient.invalidateQueries({ queryKey: socialKeys.postDetail(postId) });
      void queryClient.invalidateQueries({ queryKey: socialKeys.feed(userId) });
      void queryClient.invalidateQueries({ queryKey: ['places', 'summary'] });
    },
  });
}

/** Optimistic follow / unfollow for a user, updating profile, search, follow lists and feed. */
export function useToggleFollow() {
  const { session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      targetUserId,
      currentlyFollowing,
    }: {
      targetUserId: string;
      targetUsername?: string;
      currentlyFollowing: boolean;
    }) => {
      if (!userId) throw new Error('Inicia sesión para seguir personas.');
      if (currentlyFollowing) {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', userId)
          .eq('following_id', targetUserId);
        if (error) throw new Error('No pudimos dejar de seguir a esta persona.');
        return { following: false };
      } else {
        const { error } = await supabase
          .from('follows')
          .insert({ follower_id: userId, following_id: targetUserId });
        if (error && error.code !== '23505') {
          throw new Error('No pudimos seguir a esta persona.');
        }
        track('user_followed', { target_user_id: targetUserId });
        return { following: true };
      }
    },
    onMutate: async ({ targetUserId, targetUsername, currentlyFollowing }) => {
      const delta = currentlyFollowing ? -1 : 1;
      const nextFollowing = !currentlyFollowing;

      let prevPublic: PublicProfileData | null | undefined;
      if (targetUsername) {
        await queryClient.cancelQueries({ queryKey: socialKeys.publicProfile(targetUsername) });
        prevPublic = queryClient.getQueryData<PublicProfileData | null>(
          socialKeys.publicProfile(targetUsername),
        );
        if (prevPublic) {
          queryClient.setQueryData<PublicProfileData>(socialKeys.publicProfile(targetUsername), {
            ...prevPublic,
            isFollowing: nextFollowing,
            profile: {
              ...prevPublic.profile,
              followers_count: Math.max(0, prevPublic.profile.followers_count + delta),
            },
          });
        }
      }

      const prevSearches = queryClient.getQueriesData<PersonSummary[]>({
        queryKey: ['social', 'search'],
      });
      for (const [key, list] of prevSearches) {
        if (!list) continue;
        queryClient.setQueryData<PersonSummary[]>(
          key,
          list.map((p) =>
            p.id === targetUserId
              ? {
                  ...p,
                  is_following: nextFollowing,
                  followers_count: Math.max(0, p.followers_count + delta),
                }
              : p,
          ),
        );
      }

      const prevFollowLists = queryClient.getQueriesData<PersonSummary[]>({
        queryKey: ['social', 'follows'],
      });
      for (const [key, list] of prevFollowLists) {
        if (!list) continue;
        queryClient.setQueryData<PersonSummary[]>(
          key,
          list.map((p) =>
            p.id === targetUserId
              ? {
                  ...p,
                  is_following: nextFollowing,
                  followers_count: Math.max(0, p.followers_count + delta),
                }
              : p,
          ),
        );
      }

      return { prevPublic, prevSearches, prevFollowLists };
    },
    onError: (_err, { targetUsername }, ctx) => {
      if (targetUsername && ctx?.prevPublic) {
        queryClient.setQueryData(socialKeys.publicProfile(targetUsername), ctx.prevPublic);
      }
      for (const [key, list] of ctx?.prevSearches ?? []) {
        queryClient.setQueryData(key, list);
      }
      for (const [key, list] of ctx?.prevFollowLists ?? []) {
        queryClient.setQueryData(key, list);
      }
    },
    onSettled: (_data, _err, { targetUsername }) => {
      if (targetUsername) {
        void queryClient.invalidateQueries({ queryKey: socialKeys.publicProfile(targetUsername) });
      }
      void queryClient.invalidateQueries({ queryKey: profileKeys.me(userId) });
      void queryClient.invalidateQueries({ queryKey: socialKeys.feed(userId) });
      void queryClient.invalidateQueries({ queryKey: ['social', 'search'] });
      void queryClient.invalidateQueries({ queryKey: ['social', 'follows'] });
    },
  });
}
