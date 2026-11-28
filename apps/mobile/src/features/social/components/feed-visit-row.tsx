import { Heart } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Text } from '@/components/text';
import { PhotoPlates } from '@/features/places/components/photo-plates';
import { visitMeta } from '@/features/posts/components/visit-row';
import { photoUrl, thumbPath } from '@/features/posts/photos';
import { avatarUrl } from '@/features/profile/avatar';
import { radius, space, touchTarget, useColors } from '@/theme';

import type { FeedItem } from '../queries';

type Props = {
  item: FeedItem;
  first?: boolean;
  onOpenUser: (username: string) => void;
  onOpenPlace: (slug: string) => void;
  onOpenPost: (postId: string) => void;
  onToggleLike: (postId: string, currentlyLiked: boolean) => void;
};

/**
 * One visit entry in the following feed: flat ledger style on 1px hairlines.
 * Author, place claim + tabular score, 4:5 photo plates, recommended dishes, excerpt and
 * ink-only like button (never green: green is reserved for proof counts and WhatsApp).
 */
export function FeedVisitRow({
  item,
  first,
  onOpenUser,
  onOpenPlace,
  onOpenPost,
  onToggleLike,
}: Props) {
  const c = useColors();
  const meta = [
    item.place_area_name,
    visitMeta(item.visited_on, item.mode, item.spend_per_person_usd),
  ]
    .filter(Boolean)
    .join(' · ');

  const recommended = item.dishes.filter((d) => d.recommended).map((d) => d.name);

  return (
    <View style={[styles.wrap, !first && { borderTopWidth: 1, borderTopColor: c.line }]}>
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Perfil de ${item.author_display_name}`}
          onPress={() => onOpenUser(item.author_username)}
          style={({ pressed }) => [styles.author, pressed && { backgroundColor: c.pressed }]}
        >
          <Avatar
            uri={avatarUrl(item.author_avatar_path)}
            name={item.author_display_name}
            size={32}
          />
          <View style={styles.authorText}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {item.author_display_name}
            </Text>
            <Text variant="label" tone="textMuted" numberOfLines={1}>
              {`@${item.author_username}`}
            </Text>
          </View>
        </Pressable>

        <View
          accessible
          accessibilityLabel={`Puntaje ${item.rating} de 10`}
          style={styles.scoreWrap}
        >
          <Text variant="title" tabular>
            {item.rating}
          </Text>
          <Text variant="label" tone="textMuted" tabular>
            /10
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.place_name}, ${meta}`}
        onPress={() => onOpenPlace(item.place_slug)}
        android_ripple={{ color: c.pressed }}
        style={({ pressed }) => [styles.placeBlock, pressed && { backgroundColor: c.pressed }]}
      >
        <Text variant="title" numberOfLines={2}>
          {item.place_name}
        </Text>
        <Text variant="label" tone="textMuted" tabular numberOfLines={1}>
          {meta}
        </Text>
      </Pressable>

      {item.photos.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver visita completa en ${item.place_name}`}
          onPress={() => onOpenPost(item.id)}
        >
          <PhotoPlates
            photos={item.photos.map((p) => ({
              id: p.id,
              author: `@${item.author_username}`,
              uri: photoUrl(thumbPath(p.path)),
            }))}
          />
        </Pressable>
      ) : null}

      {item.body ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver visita completa en ${item.place_name}`}
          onPress={() => onOpenPost(item.id)}
        >
          <Text variant="body" numberOfLines={4}>
            {item.body}
          </Text>
        </Pressable>
      ) : null}

      {recommended.length > 0 ? (
        <Text variant="label" tone="textMuted" numberOfLines={2}>
          <Text variant="labelStrong">Recomendó: </Text>
          {recommended.join(', ')}
        </Text>
      ) : null}

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: item.liked_by_me }}
          accessibilityLabel={
            item.liked_by_me
              ? `Quitar me gusta, ${item.likes_count} me gusta`
              : `Dar me gusta, ${item.likes_count} me gusta`
          }
          onPress={() => onToggleLike(item.id, item.liked_by_me)}
          android_ripple={{ color: c.pressed }}
          style={({ pressed }) => [styles.actionBtn, pressed && { backgroundColor: c.pressed }]}
        >
          <Heart
            size={18}
            color={item.liked_by_me ? c.text : c.textMuted}
            strokeWidth={2}
            fill={item.liked_by_me ? c.text : 'transparent'}
          />
          <Text
            variant={item.liked_by_me ? 'bodyStrong' : 'bodySmall'}
            tone={item.liked_by_me ? 'text' : 'textMuted'}
            tabular
          >
            {item.likes_count > 0 ? String(item.likes_count) : 'Me gusta'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver detalle de la visita en ${item.place_name}`}
          onPress={() => onOpenPost(item.id)}
          android_ripple={{ color: c.pressed }}
          style={({ pressed }) => [styles.actionBtn, pressed && { backgroundColor: c.pressed }]}
        >
          <Text variant="bodySmall" tone="textMuted">
            Ver visita
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: space.lg, gap: space.sm },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  author: {
    flex: 1,
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderRadius: radius.sm,
  },
  authorText: { flex: 1, gap: space.xxs },
  scoreWrap: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  placeBlock: { gap: space.xxs, borderRadius: radius.sm, paddingVertical: space.xxs },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: -space.sm,
  },
  actionBtn: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
  },
});
