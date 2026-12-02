import { PAYMENT_METHOD_LABELS, SERVICE_MODE_LABELS, formatUsd } from '@crumbz/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Ban, ChevronLeft, ChevronRight, Flag, Heart } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { useSession } from '@/features/auth/auth-provider';
import { PhotoPlates } from '@/features/places/components/photo-plates';
import { placeMeta } from '@/features/places/components/place-row';
import { visitMeta } from '@/features/posts/components/visit-row';
import { photoUrl, thumbPath } from '@/features/posts/photos';
import { avatarUrl } from '@/features/profile/avatar';
import { ReportSheet } from '@/features/safety/components/report-sheet';
import { useToggleBlockUser } from '@/features/safety/queries';
import { usePostDetail, useToggleLikePost } from '@/features/social/queries';
import { track } from '@/lib/analytics';
import { radius, space, touchTarget, useColors } from '@/theme';

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;

/** Full visit detail: author, place, score, photos, dishes, practical facts reported and likes. */
export default function PostDetailScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const { data: post, isPending, isError, refetch } = usePostDetail(id);
  const toggleLike = useToggleLikePost();
  const toggleBlock = useToggleBlockUser();
  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [confirmBlockOpen, setConfirmBlockOpen] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  useEffect(() => {
    if (!post) return;
    track('post_viewed', { post_id: post.id, place_id: post.place.id });
  }, [post]);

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

  if (isError || !post) {
    return (
      <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
        <View style={styles.appBar}>
          <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
        </View>
        <View style={styles.fallback}>
          <Text variant="title">
            {isError ? 'No pudimos cargar la visita' : 'Esta visita no está disponible'}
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

  const pMeta = placeMeta(post.place.kind, post.place.service_modes, post.place.area_name);
  const practical: { label: string; value: string }[] = [
    { label: 'Modalidad', value: SERVICE_MODE_LABELS[post.mode] },
  ];
  if (post.spend != null) {
    practical.push({ label: 'Gasto por persona', value: formatUsd(Number(post.spend)) });
  }
  if (post.payment_methods.length > 0) {
    practical.push({
      label: 'Pagó con',
      value: post.payment_methods.map((m) => PAYMENT_METHOD_LABELS[m]).join(', '),
    });
  }
  if (post.has_parking != null) {
    practical.push({
      label: 'Estacionamiento',
      value: post.has_parking ? 'Sí había' : 'No había',
    });
  }

  const isOwnPost = session?.user.id === post.author.id;

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.appBar}>
        <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
        {!isOwnPost ? (
          <View style={styles.appBarEnd}>
            <IconButton
              icon={Flag}
              accessibilityLabel="Reportar visita"
              onPress={() => setReportSheetOpen(true)}
            />
            <IconButton
              icon={Ban}
              accessibilityLabel={`Bloquear a @${post.author.username}`}
              onPress={() => setConfirmBlockOpen(true)}
            />
          </View>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver perfil de ${post.author.display_name}`}
          onPress={() => router.push(`/user/${post.author.username}`)}
          android_ripple={{ color: c.pressed }}
          style={({ pressed }) => [styles.authorRow, pressed && { backgroundColor: c.pressed }]}
        >
          <Avatar
            uri={avatarUrl(post.author.avatar_path)}
            name={post.author.display_name}
            size={44}
          />
          <View style={styles.authorText}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {post.author.display_name}
            </Text>
            <Text variant="label" tone="textMuted" numberOfLines={1}>
              {`@${post.author.username} · ${visitMeta(post.visited_on, post.mode, null)}`}
            </Text>
          </View>
          <ChevronRight size={18} color={c.textMuted} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver lugar ${post.place.name}`}
          onPress={() => router.push(`/place/${post.place.slug}`)}
          android_ripple={{ color: c.pressed }}
          style={({ pressed }) => [
            styles.placeRow,
            { borderTopColor: c.line, borderBottomColor: c.line },
            pressed && { backgroundColor: c.pressed },
          ]}
        >
          <View style={styles.placeText}>
            <Text variant="headline">{post.place.name}</Text>
            {pMeta ? (
              <Text variant="bodySmall" tone="textMuted">
                {pMeta}
              </Text>
            ) : null}
          </View>
          <View
            accessible
            accessibilityLabel={`Puntaje ${post.rating} de 10`}
            style={[styles.scoreBadge, { backgroundColor: c.surface }]}
          >
            <Text variant="title" tabular>
              {post.rating}
            </Text>
            <Text variant="label" tone="textMuted" tabular>
              /10
            </Text>
          </View>
        </Pressable>

        {post.photos.length > 0 ? (
          <PhotoPlates
            photos={post.photos.map((p) => ({
              id: p.id,
              author: `@${post.author.username}`,
              uri: photoUrl(thumbPath(p.path)),
            }))}
          />
        ) : null}

        {post.body ? <Text variant="body">{post.body}</Text> : null}

        {post.dishes.length > 0 ? (
          <View style={styles.section}>
            <Text variant="title" accessibilityRole="header">
              Platos probados
            </Text>
            <View>
              {post.dishes.map((d, i) => (
                <View
                  key={d.id}
                  style={[styles.factRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}
                >
                  <Text variant="bodyStrong" style={styles.factClaim}>
                    {d.name}
                  </Text>
                  {d.recommended ? (
                    <Text variant="labelStrong" tone="proof">
                      Recomendado
                    </Text>
                  ) : (
                    <Text variant="label" tone="textMuted">
                      Probado
                    </Text>
                  )}
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text variant="title" accessibilityRole="header">
            Detalles de la visita
          </Text>
          <View>
            {practical.map((f, i) => (
              <View
                key={f.label}
                style={[styles.factRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}
              >
                <Text variant="body" tone="textMuted" style={styles.factClaim}>
                  {f.label}
                </Text>
                <Text variant="bodyStrong" tabular style={styles.factValue}>
                  {f.value}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.likeBar, { borderTopColor: c.line }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: post.liked_by_me }}
            accessibilityLabel={
              post.liked_by_me
                ? `Quitar me gusta, ${post.likes_count} me gusta`
                : `Dar me gusta, ${post.likes_count} me gusta`
            }
            onPress={() =>
              toggleLike.mutate({ postId: post.id, currentlyLiked: post.liked_by_me })
            }
            android_ripple={{ color: c.pressed }}
            style={({ pressed }) => [styles.likeBtn, pressed && { backgroundColor: c.pressed }]}
          >
            <Heart
              size={22}
              color={post.liked_by_me ? c.text : c.textMuted}
              strokeWidth={2}
              fill={post.liked_by_me ? c.text : 'transparent'}
            />
            <Text
              variant={post.liked_by_me ? 'bodyStrong' : 'body'}
              tone={post.liked_by_me ? 'text' : 'textMuted'}
              tabular
            >
              {post.likes_count === 0
                ? 'Me gusta'
                : post.likes_count === 1
                  ? '1 me gusta'
                  : `${post.likes_count} me gusta`}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <ReportSheet
        visible={reportSheetOpen}
        targetType="post"
        targetId={post.id}
        targetLabel={`Visita de @${post.author.username} en ${post.place.name}`}
        onClose={() => setReportSheetOpen(false)}
      />

      <ConfirmDialog
        visible={confirmBlockOpen}
        title={`¿Bloquear a @${post.author.username}?`}
        message="Dejarás de ver sus visitas, fotos y listas, y ambos dejarán de seguirse."
        confirmLabel="Bloquear"
        destructive
        onCancel={() => setConfirmBlockOpen(false)}
        onConfirm={() => {
          setConfirmBlockOpen(false);
          toggleBlock.mutate(
            {
              targetUserId: post.author.id,
              targetProfile: post.author,
              currentlyBlocked: false,
            },
            { onSuccess: () => back() },
          );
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fallback: { paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.sm },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.lg },
  authorRow: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.sm,
  },
  authorText: { flex: 1, gap: space.xxs },
  placeRow: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  placeText: { flex: 1, gap: space.xxs },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    gap: 2,
  },
  section: { gap: space.xs },
  factRow: {
    minHeight: touchTarget,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  factClaim: { flex: 1 },
  factValue: { textAlign: 'right', flexShrink: 1 },
  likeBar: {
    borderTopWidth: 1,
    paddingTop: space.md,
    flexDirection: 'row',
  },
  likeBtn: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    marginLeft: -space.md,
    borderRadius: radius.pill,
  },
});
