import { router } from 'expo-router';
import { Plus, Search, Users } from 'lucide-react-native';
import { useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { PendingVisits } from '@/features/posts/components/pending-visits';
import { useMyProfile } from '@/features/profile/queries';
import { FeedVisitRow } from '@/features/social/components/feed-visit-row';
import { useFeedPosts, useToggleLikePost } from '@/features/social/queries';
import { space, touchTarget, useColors } from '@/theme';

/**
 * Home feed: recent visits from followed people plus the user's own visits, with offline
 * pending visits at the top and one-tap access to publish a visit or discover people.
 * TODO(scale): FlashList when feeds grow long.
 */
export default function HomeScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data: profile } = useMyProfile();
  const feed = useFeedPosts();
  const toggleLike = useToggleLikePost();

  const items = useMemo(() => feed.data?.pages.flat() ?? [], [feed.data]);
  const firstName = profile?.display_name.split(' ')[0];
  const followingNone = (profile?.following_count ?? 0) === 0;

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text variant="headline" accessibilityRole="header">
          crumbz
        </Text>
        <View style={styles.headerEnd}>
          <IconButton
            icon={Users}
            accessibilityLabel="Buscar personas"
            onPress={() => router.push('/people')}
          />
          <IconButton
            icon={Search}
            accessibilityLabel="Buscar un lugar"
            onPress={() => router.push('/add-place')}
          />
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefetching && !feed.isFetchingNextPage}
            onRefresh={() => void feed.refetch()}
            tintColor={c.textMuted}
          />
        }
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
        }}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <View style={styles.topActions}>
            <PendingVisits limit={2} />
            {/* Publishing a visit stays the central action. */}
            <View style={styles.ctaRow}>
              <Button
                label="¿Dónde comiste?"
                icon={Plus}
                variant="inverse"
                onPress={() => router.push({ pathname: '/add-place', params: { next: 'visit' } })}
              />
            </View>
            {followingNone && items.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Todavía no sigues a nadie. Buscar personas."
                onPress={() => router.push('/people')}
                android_ripple={{ color: c.pressed }}
                style={({ pressed }) => [
                  styles.nudge,
                  { borderTopColor: c.line, borderBottomColor: c.line },
                  pressed && { backgroundColor: c.pressed },
                ]}
              >
                <View style={styles.nudgeText}>
                  <Text variant="bodyStrong">Sigue a más personas</Text>
                  <Text variant="label" tone="textMuted">
                    Por ahora solo ves tus visitas. Busca gente en Caracas para ver dónde comen.
                  </Text>
                </View>
                <Users size={18} color={c.textMuted} />
              </Pressable>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          feed.isPending ? (
            <View style={styles.center}>
              <ActivityIndicator color={c.textMuted} />
            </View>
          ) : feed.isError ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void feed.refetch()}
              style={styles.empty}
            >
              <Text variant="title">No pudimos cargar tu inicio</Text>
              <Text variant="bodySmall" tone="danger">
                Revisa tu conexión y toca aquí para reintentar.
              </Text>
            </Pressable>
          ) : (
            <View style={styles.empty}>
              <Text variant="title">{firstName ? `Hola, ${firstName}` : 'Hola'}</Text>
              <Text variant="bodySmall" tone="textMuted">
                Aquí verás las visitas de la gente que sigues y las tuyas. Publica tu primera visita
                o busca personas para empezar.
              </Text>
              <View style={styles.ctaRow}>
                <Button
                  label="Buscar personas"
                  icon={Users}
                  variant="outline"
                  onPress={() => router.push('/people')}
                />
              </View>
            </View>
          )
        }
        ListFooterComponent={
          feed.isFetchingNextPage ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator size="small" color={c.textMuted} />
            </View>
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <FeedVisitRow
            item={item}
            first={index === 0}
            onOpenUser={(username) => router.push(`/user/${username}`)}
            onOpenPlace={(slug) => router.push(`/place/${slug}`)}
            onOpenPost={(postId) => router.push(`/post/${postId}`)}
            onToggleLike={(postId, currentlyLiked) =>
              toggleLike.mutate({ postId, currentlyLiked })
            }
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: space.lg,
    paddingRight: space.xs,
    paddingTop: space.sm,
  },
  headerEnd: { flexDirection: 'row' },
  list: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  emptyContainer: { flexGrow: 1, paddingHorizontal: space.lg, paddingBottom: space.xl },
  topActions: { paddingTop: space.md, gap: space.md, paddingBottom: space.xs },
  ctaRow: { flexDirection: 'row' },
  nudge: {
    minHeight: touchTarget + space.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  nudgeText: { flex: 1, gap: space.xxs },
  center: { paddingVertical: space.xxl, alignItems: 'center' },
  empty: { gap: space.sm, paddingTop: space.xl },
  footerLoader: { paddingVertical: space.lg, alignItems: 'center' },
});
