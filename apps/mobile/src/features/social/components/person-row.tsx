import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Text } from '@/components/text';
import { avatarUrl } from '@/features/profile/avatar';
import { radius, space, touchTarget, useColors } from '@/theme';

import type { PersonSummary } from '../queries';

type Props = {
  person: PersonSummary;
  isMe?: boolean;
  first?: boolean;
  busy?: boolean;
  onOpen: (username: string) => void;
  onToggleFollow: (person: PersonSummary) => void;
};

/** One person in discovery, followers or following lists. */
export function PersonRow({ person, isMe, first, busy, onOpen, onToggleFollow }: Props) {
  const c = useColors();
  const meta = [
    `@${person.username}`,
    `${person.posts_count} ${person.posts_count === 1 ? 'visita' : 'visitas'}`,
  ].join(' · ');

  return (
    <View style={[styles.row, !first && { borderTopWidth: 1, borderTopColor: c.line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${person.display_name}, ${meta}`}
        onPress={() => onOpen(person.username)}
        android_ripple={{ color: c.pressed }}
        style={({ pressed }) => [styles.main, pressed && { backgroundColor: c.pressed }]}
      >
        <Avatar uri={avatarUrl(person.avatar_path)} name={person.display_name} size={44} />
        <View style={styles.text}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {person.display_name}
          </Text>
          <Text variant="label" tone="textMuted" tabular numberOfLines={1}>
            {meta}
          </Text>
        </View>
      </Pressable>

      {!isMe ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: person.is_following, disabled: busy }}
          accessibilityLabel={
            person.is_following
              ? `Dejar de seguir a ${person.display_name}`
              : `Seguir a ${person.display_name}`
          }
          disabled={busy}
          onPress={() => onToggleFollow(person)}
          style={({ pressed }) => [
            styles.followBtn,
            person.is_following
              ? { borderWidth: 1, borderColor: c.text, backgroundColor: 'transparent' }
              : { backgroundColor: c.inverse },
            pressed && styles.pressed,
          ]}
        >
          <Text
            variant="bodySmall"
            tone={person.is_following ? 'text' : 'textOnInverse'}
            numberOfLines={1}
          >
            {person.is_following ? 'Siguiendo' : 'Seguir'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + space.md,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  main: {
    flex: 1,
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.sm,
  },
  text: { flex: 1, gap: space.xxs },
  followBtn: {
    minHeight: touchTarget,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
});
