import { router } from 'expo-router';
import { ArrowLeft, ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { avatarUrl } from '@/features/profile/avatar';
import {
  useBlockedUsers,
  useToggleBlockUser,
  type BlockedUser,
} from '@/features/safety/queries';
import { radius, space, touchTarget, useColors } from '@/theme';

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;

/** Lists accounts blocked by the current user with one-tap unblock confirmation. */
export default function BlockedUsersScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data: blocked, isPending, isError, refetch } = useBlockedUsers();
  const toggleBlock = useToggleBlockUser();
  const [unblocking, setUnblocking] = useState<BlockedUser | null>(null);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.appBar}>
        <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
        <Text variant="title" accessibilityRole="header">
          Cuentas bloqueadas
        </Text>
      </View>

      {isPending ? (
        <View style={styles.center}>
          <ActivityIndicator color={c.textMuted} />
        </View>
      ) : isError ? (
        <View style={styles.empty}>
          <Text variant="title">No pudimos cargar tus bloqueos</Text>
          <Pressable accessibilityRole="button" onPress={() => refetch()}>
            <Text variant="bodySmall" tone="danger">
              Revisa tu conexión y toca aquí para reintentar.
            </Text>
          </Pressable>
        </View>
      ) : !blocked || blocked.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="title">No tienes cuentas bloqueadas</Text>
          <Text variant="body" tone="textMuted">
            Cuando bloquees a alguien, dejarás de ver sus visitas, fotos y listas.
          </Text>
        </View>
      ) : (
        <FlatList
          data={blocked}
          keyExtractor={(item) => item.blocked_id}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space.xl }]}
          renderItem={({ item, index }) => (
            <View
              style={[
                styles.row,
                index > 0 && { borderTopWidth: 1, borderTopColor: c.line },
              ]}
            >
              <Avatar
                uri={avatarUrl(item.profile.avatar_path)}
                name={item.profile.display_name}
                size={44}
              />
              <View style={styles.identity}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {item.profile.display_name}
                </Text>
                <Text variant="label" tone="textMuted" numberOfLines={1}>
                  {`@${item.profile.username}`}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Desbloquear a ${item.profile.display_name}`}
                disabled={toggleBlock.isPending}
                onPress={() => setUnblocking(item)}
                android_ripple={{ color: c.pressed }}
                style={({ pressed }) => [
                  styles.unblockBtn,
                  { borderColor: c.line },
                  pressed && { backgroundColor: c.pressed },
                ]}
              >
                <Text variant="bodySmall">Desbloquear</Text>
              </Pressable>
            </View>
          )}
        />
      )}

      {toggleBlock.error ? (
        <View style={[styles.errorBar, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
          <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
            {toggleBlock.error.message}
          </Text>
        </View>
      ) : null}

      <ConfirmDialog
        visible={!!unblocking}
        title={unblocking ? `¿Desbloquear a @${unblocking.profile.username}?` : ''}
        message="Volverás a ver sus visitas, fotos y listas públicas."
        confirmLabel="Desbloquear"
        onCancel={() => setUnblocking(null)}
        onConfirm={() => {
          if (!unblocking) return;
          const target = unblocking;
          setUnblocking(null);
          toggleBlock.mutate({
            targetUserId: target.blocked_id,
            targetProfile: target.profile,
            currentlyBlocked: true,
          });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.xs,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.sm },
  list: { paddingHorizontal: space.lg, paddingTop: space.sm },
  row: {
    minHeight: touchTarget + space.md,
    paddingVertical: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  identity: { flex: 1, gap: space.xxs },
  unblockBtn: {
    minHeight: touchTarget,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorBar: { paddingHorizontal: space.lg, paddingTop: space.sm },
});
