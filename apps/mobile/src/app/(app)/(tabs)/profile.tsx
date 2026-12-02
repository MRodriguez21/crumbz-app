import { PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from '@crumbz/shared';
import { router } from 'expo-router';
import { ChevronRight, Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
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
import { useBlockedUsers } from '@/features/safety/queries';
import { space, touchTarget, useColors } from '@/theme';

export default function MyProfileScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data: profile } = useMyProfile();
  const { data: cities } = useCities();
  const { data: myLists } = useMyLists();
  const { data: blockedUsers } = useBlockedUsers();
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

        <View style={styles.accountSection}>
          <Text variant="title" accessibilityRole="header">
            Cuenta y privacidad
          </Text>
          <View style={[styles.accountList, { borderBottomColor: c.line }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cuentas bloqueadas"
              onPress={() => router.push('/profile/blocked')}
              android_ripple={{ color: c.pressed }}
              style={({ pressed }) => [
                styles.accountRow,
                { borderTopColor: c.line },
                pressed && { backgroundColor: c.pressed },
              ]}
            >
              <View style={styles.accountRowText}>
                <Text variant="body">Cuentas bloqueadas</Text>
              </View>
              {blockedUsers && blockedUsers.length > 0 ? (
                <Text variant="label" tone="textMuted" tabular>
                  {blockedUsers.length}
                </Text>
              ) : null}
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>

            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Soporte y moderación, ${SUPPORT_EMAIL}`}
              onPress={() =>
                Linking.openURL(
                  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Soporte crumbz')}`,
                )
              }
              android_ripple={{ color: c.pressed }}
              style={({ pressed }) => [
                styles.accountRow,
                { borderTopColor: c.line },
                pressed && { backgroundColor: c.pressed },
              ]}
            >
              <View style={styles.accountRowText}>
                <Text variant="body">Soporte y moderación</Text>
                <Text variant="label" tone="textMuted">
                  {SUPPORT_EMAIL}
                </Text>
              </View>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>

            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Política de privacidad"
              onPress={() => void Linking.openURL(PRIVACY_URL)}
              android_ripple={{ color: c.pressed }}
              style={({ pressed }) => [
                styles.accountRow,
                { borderTopColor: c.line },
                pressed && { backgroundColor: c.pressed },
              ]}
            >
              <View style={styles.accountRowText}>
                <Text variant="body">Política de privacidad</Text>
              </View>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>

            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Términos de uso"
              onPress={() => void Linking.openURL(TERMS_URL)}
              android_ripple={{ color: c.pressed }}
              style={({ pressed }) => [
                styles.accountRow,
                { borderTopColor: c.line },
                pressed && { backgroundColor: c.pressed },
              ]}
            >
              <View style={styles.accountRowText}>
                <Text variant="body">Términos de uso</Text>
              </View>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Eliminar cuenta"
              onPress={() => router.push('/profile/delete-account')}
              android_ripple={{ color: c.pressed }}
              style={({ pressed }) => [
                styles.accountRow,
                { borderTopColor: c.line },
                pressed && { backgroundColor: c.pressed },
              ]}
            >
              <View style={styles.accountRowText}>
                <Text variant="body" tone="danger">
                  Eliminar cuenta
                </Text>
              </View>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>
          </View>
        </View>

        <View style={styles.signOut}>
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
  accountSection: { gap: space.sm },
  accountList: { borderBottomWidth: 1 },
  accountRow: {
    minHeight: touchTarget + space.xs,
    borderTopWidth: 1,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  accountRowText: { flex: 1, gap: space.xxs },
  signOut: { flexDirection: 'row' },
});
