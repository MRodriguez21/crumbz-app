import { APP_NAME, profileWebUrl } from '@crumbz/shared';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  Ban,
  ChevronLeft,
  ChevronRight,
  Flag,
  Share as ShareIos,
  Share2,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { useSession } from '@/features/auth/auth-provider';
import { VisitRow, visitMeta } from '@/features/posts/components/visit-row';
import { photoUrl, thumbPath } from '@/features/posts/photos';
import { avatarUrl } from '@/features/profile/avatar';
import { ReportSheet } from '@/features/safety/components/report-sheet';
import { useIsUserBlocked, useToggleBlockUser } from '@/features/safety/queries';
import { usePublicProfile, useToggleFollow } from '@/features/social/queries';
import { space, touchTarget, useColors } from '@/theme';

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;
const ShareIcon = Platform.OS === 'ios' ? ShareIos : Share2;

/** Public profile: identity, follow button, stats, public lists and visits. */
export default function PublicProfileScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { username } = useLocalSearchParams<{ username: string }>();
  const { session } = useSession();
  const { data, isPending, isError, refetch } = usePublicProfile(username);
  const toggleFollow = useToggleFollow();
  const toggleBlock = useToggleBlockUser();
  const isBlocked = useIsUserBlocked(data?.profile.id);
  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [confirmBlockOpen, setConfirmBlockOpen] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (isPending) {
    return (
      <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
        <View style={styles.appBar}>
          <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
        </View>
        <View style={styles.center}>
          <ActivityIndicator color={c.textMuted} />
        </View>
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
        <View style={styles.appBar}>
          <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
        </View>
        <View style={styles.fallback}>
          <Text variant="title">
            {isError ? 'No pudimos cargar este perfil' : 'Este usuario no existe'}
          </Text>
          {isError ? (
            <Pressable accessibilityRole="button" onPress={() => refetch()}>
              <Text variant="bodySmall" tone="danger">
                Toca aquí para reintentar.
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  const { profile, isFollowing, lists, visits } = data;
  const isMe = session?.user.id === profile.id;

  const stats: { label: string; value: number; onPress?: () => void }[] = [
    { label: 'visitas', value: profile.posts_count },
    { label: 'listas', value: lists.length },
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
        <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
        <View style={styles.appBarEnd}>
          <IconButton
            icon={ShareIcon}
            accessibilityLabel="Compartir perfil"
            onPress={() => {
              const url = profileWebUrl(profile.username);
              void Share.share({ message: `@${profile.username} en ${APP_NAME}\n${url}`, url });
            }}
          />
          {!isMe ? (
            <>
              <IconButton
                icon={Flag}
                accessibilityLabel="Reportar perfil"
                onPress={() => setReportSheetOpen(true)}
              />
              <IconButton
                icon={Ban}
                accessibilityLabel={
                  isBlocked ? `Desbloquear a @${profile.username}` : `Bloquear a @${profile.username}`
                }
                active={isBlocked}
                onPress={() => setConfirmBlockOpen(true)}
              />
            </>
          ) : null}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.identity}>
          <Avatar uri={avatarUrl(profile.avatar_path)} name={profile.display_name} size={88} />
          <View style={styles.names}>
            <Text variant="headline" accessibilityRole="header">
              {profile.display_name}
            </Text>
            <Text variant="bodySmall" tone="textMuted">
              {`@${profile.username}${profile.city?.name ? ` · ${profile.city.name}` : ''}`}
            </Text>
          </View>
          {!isBlocked && profile.bio ? <Text>{profile.bio}</Text> : null}
          {!isMe && !isBlocked ? (
            <View style={styles.followRow}>
              <Button
                label={isFollowing ? 'Siguiendo' : 'Seguir'}
                variant={isFollowing ? 'outline' : 'inverse'}
                disabled={toggleFollow.isPending}
                onPress={() =>
                  toggleFollow.mutate({
                    targetUserId: profile.id,
                    targetUsername: profile.username,
                    currentlyFollowing: isFollowing,
                  })
                }
              />
            </View>
          ) : null}
        </View>

        {isBlocked ? (
          <View style={[styles.blockedPanel, { borderTopColor: c.line }]}>
            <Text variant="title" accessibilityRole="header">
              {`Bloqueaste a @${profile.username}`}
            </Text>
            <Text variant="body" tone="textMuted">
              Ya no ves sus visitas, fotos ni listas. Si cambias de opinión, puedes desbloquear
              esta cuenta cuando quieras.
            </Text>
            <View style={styles.followRow}>
              <Button
                label="Desbloquear"
                variant="outline"
                loading={toggleBlock.isPending}
                onPress={() => setConfirmBlockOpen(true)}
              />
            </View>
          </View>
        ) : (
          <>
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

            {lists.length > 0 ? (
              <View style={styles.section}>
                <Text variant="title" accessibilityRole="header">
                  Listas públicas
                </Text>
                <View>
                  {lists.map((list, i) => {
                    const count = list.items.length;
                    const meta = [
                      list.is_ranked ? 'Ranking' : 'Lista',
                      list.tag?.name,
                      `${count} ${count === 1 ? 'lugar' : 'lugares'}`,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <Pressable
                        key={list.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${list.title}, ${meta}`}
                        onPress={() => router.push(`/lists/${list.id}`)}
                        android_ripple={{ color: c.pressed }}
                        style={({ pressed }) => [
                          styles.listRow,
                          i > 0 && { borderTopWidth: 1, borderTopColor: c.line },
                          pressed && { backgroundColor: c.pressed },
                        ]}
                      >
                        <View style={styles.listRowText}>
                          <Text variant="bodyStrong" numberOfLines={1}>
                            {list.title}
                          </Text>
                          <Text variant="label" tone="textMuted" tabular numberOfLines={1}>
                            {meta}
                          </Text>
                        </View>
                        <ChevronRight size={18} color={c.textMuted} />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.section}>
              <Text variant="title" accessibilityRole="header">
                Visitas
              </Text>
              {visits.length === 0 ? (
                <Text variant="bodySmall" tone="textMuted">
                  Todavía no ha publicado visitas.
                </Text>
              ) : (
                <View>
                  {visits.map((v, i) => {
                    const cover = [...v.photos].sort((a, b) => a.position - b.position)[0];
                    return (
                      <VisitRow
                        key={v.id}
                        first={i === 0}
                        title={v.place?.name ?? 'Lugar no disponible'}
                        meta={visitMeta(v.visited_on, v.mode, v.spend_per_person_usd)}
                        rating={v.rating}
                        thumbUri={cover ? photoUrl(thumbPath(cover.storage_path)) : null}
                        excerpt={v.body}
                        onPress={() => router.push(`/post/${v.id}`)}
                      />
                    );
                  })}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <ReportSheet
        visible={reportSheetOpen}
        targetType="profile"
        targetId={profile.id}
        targetLabel={`@${profile.username}`}
        onClose={() => setReportSheetOpen(false)}
      />

      <ConfirmDialog
        visible={confirmBlockOpen}
        title={
          isBlocked
            ? `¿Desbloquear a @${profile.username}?`
            : `¿Bloquear a @${profile.username}?`
        }
        message={
          isBlocked
            ? 'Volverás a ver sus visitas, fotos y listas públicas.'
            : 'Dejarás de ver sus visitas, fotos y listas, y ambos dejarán de seguirse.'
        }
        confirmLabel={isBlocked ? 'Desbloquear' : 'Bloquear'}
        destructive={!isBlocked}
        onCancel={() => setConfirmBlockOpen(false)}
        onConfirm={() => {
          setConfirmBlockOpen(false);
          toggleBlock.mutate({
            targetUserId: profile.id,
            targetProfile: {
              id: profile.id,
              username: profile.username,
              display_name: profile.display_name,
              avatar_path: profile.avatar_path,
            },
            currentlyBlocked: isBlocked,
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
    justifyContent: 'space-between',
    paddingHorizontal: space.xs,
  },
  appBarEnd: { flexDirection: 'row' },
  blockedPanel: { borderTopWidth: 1, paddingTop: space.xl, gap: space.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fallback: { paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.sm },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xl },
  identity: { gap: space.md },
  names: { gap: space.xxs },
  followRow: { flexDirection: 'row', paddingTop: space.xs },
  stats: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  stat: { flex: 1, paddingVertical: space.md, alignItems: 'center', gap: space.xxs },
  section: { gap: space.sm },
  listRow: {
    minHeight: touchTarget + space.sm,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  listRowText: { flex: 1, gap: space.xxs },
});
