import { router } from 'expo-router';
import { Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { useSignOut } from '@/features/auth/use-sign-out';
import { useMyLists } from '@/features/lists/queries';
import { MyVisits } from '@/features/posts/components/my-visits';
import { PendingVisits } from '@/features/posts/components/pending-visits';
import { avatarUrl } from '@/features/profile/avatar';
import { useCities, useMyProfile } from '@/features/profile/queries';
import { space, useColors } from '@/theme';

export default function MyProfileScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data: profile } = useMyProfile();
  const { data: cities } = useCities();
  const { data: myLists } = useMyLists();
  const signOut = useSignOut();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  // Guards guarantee a profile here; render nothing during the brief refetch gap.
  if (!profile) return null;

  const city = cities?.find((x) => x.id === profile.home_city_id)?.name;

  const stats: { label: string; value: number; onPress?: () => void }[] = [
    { label: 'visitas', value: profile.posts_count },
    { label: 'listas', value: myLists?.length ?? 0, onPress: () => router.push('/lists') },
    {
      label: 'seguidores',
      value: profile.followers_count,
      onPress: () =>
        router.push({
          pathname: `/user/${profile.username}/follows`,
          params: { tab: 'followers', userId: profile.id },
        }),
    },
    {
      label: 'siguiendo',
      value: profile.following_count,
      onPress: () =>
        router.push({
          pathname: `/user/${profile.username}/follows`,
          params: { tab: 'following', userId: profile.id },
        }),
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.appBar}>
        {/* Tab root: no back button; edit sits on the right. */}
        <View />
        <IconButton
          icon={Pencil}
          accessibilityLabel="Editar perfil"
          onPress={() => router.push('/profile/edit')}
        />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: space.xl }]}>
        <View style={styles.identity}>
          <Avatar uri={avatarUrl(profile.avatar_path)} name={profile.display_name} size={88} />
          <View style={styles.names}>
            <Text variant="headline" accessibilityRole="header">
              {profile.display_name}
            </Text>
            <Text variant="bodySmall" tone="textMuted">
              {`@${profile.username}${city ? ` · ${city}` : ''}`}
            </Text>
          </View>
          {profile.bio ? <Text>{profile.bio}</Text> : null}
        </View>

        <View style={[styles.stats, { borderColor: c.line }]}>
          {stats.map((s, i) => (
            <Pressable
              key={s.label}
              disabled={!s.onPress}
              onPress={s.onPress}
              accessibilityRole={s.onPress ? 'button' : undefined}
              accessibilityLabel={`${s.value} ${s.label}`}
              android_ripple={s.onPress ? { color: c.pressed } : undefined}
              style={({ pressed }) => [
                styles.stat,
                i > 0 && { borderLeftWidth: 1, borderLeftColor: c.line },
                pressed && s.onPress && { backgroundColor: c.pressed },
              ]}
            >
              <Text variant="title" tabular>
                {s.value}
              </Text>
              <Text variant="label" tone="textMuted">
                {s.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <PendingVisits showAll />
        <MyVisits />

        <View style={[styles.signOut, { borderTopColor: c.line }]}>
          <Button
            label="Cerrar sesión"
            variant="outline"
            onPress={() => setConfirmingSignOut(true)}
          />
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirmingSignOut}
        title="¿Cerrar sesión?"
        message="Puedes volver a entrar cuando quieras."
        confirmLabel="Cerrar sesión"
        onCancel={() => setConfirmingSignOut(false)}
        onConfirm={() => {
          setConfirmingSignOut(false);
          void signOut();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  appBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.xs,
  },
  content: { paddingHorizontal: space.lg, gap: space.xl },
  identity: { gap: space.md },
  names: { gap: space.xxs },
  stats: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  stat: { flex: 1, paddingVertical: space.md, alignItems: 'center', gap: space.xxs },
  signOut: { flexDirection: 'row', borderTopWidth: 1, paddingTop: space.xl },
});
