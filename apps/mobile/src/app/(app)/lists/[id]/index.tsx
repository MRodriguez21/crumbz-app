import { APP_NAME, listWebUrl, moveItemInOrder } from '@crumbz/shared';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  ChevronLeft,
  Pencil,
  Plus,
  Share as ShareIos,
  Share2,
  Trash2,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { useSession } from '@/features/auth/auth-provider';
import { AddPlaceToListSheet } from '@/features/lists/components/add-place-sheet';
import { ReorderableListItem } from '@/features/lists/components/reorderable-list-item';
import {
  useDeleteList,
  useListDetail,
  useMoveListItem,
  useRemoveListItem,
} from '@/features/lists/queries';
import { placeMeta } from '@/features/places/components/place-row';
import { track } from '@/lib/analytics';
import { space, touchTarget, useColors } from '@/theme';

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;
const ShareIcon = Platform.OS === 'ios' ? ShareIos : Share2;

export default function ListDetailScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: list, isPending, isError, refetch } = useListDetail(id);
  const moveItem = useMoveListItem(id ?? '');
  const removeItem = useRemoveListItem(id ?? '');
  const deleteList = useDeleteList();

  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/lists'));

  const existingPlaceIds = useMemo(
    () => new Set((list?.items ?? []).map((i) => i.place_id).filter(Boolean) as string[]),
    [list?.items],
  );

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

  if (isError || !list) {
    return (
      <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
        <View style={styles.appBar}>
          <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
        </View>
        <View style={styles.fallback}>
          <Text variant="title">
            {isError ? 'No pudimos cargar la lista' : 'Esta lista ya no existe'}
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

  const isOwner = list.user_id === session?.user.id;
  const count = list.items.length;
  const meta = [
    list.is_ranked ? 'Ranking' : 'Lista',
    list.tag?.name,
    list.is_public ? 'Pública' : 'Privada',
    `${count} ${count === 1 ? 'lugar' : 'lugares'}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const handleMove = (itemId: string, toIndex: number) => {
    const computed = moveItemInOrder(list.items, itemId, toIndex);
    if (!computed.moved) return;
    moveItem.mutate({
      itemId,
      toIndex,
      prevId: computed.prevId,
      nextId: computed.nextId,
    });
  };

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.appBar}>
        <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
        <View style={styles.appBarEnd}>
          {isOwner ? (
            <>
              <IconButton
                icon={Plus}
                accessibilityLabel="Agregar lugar a la lista"
                onPress={() => setAddSheetOpen(true)}
              />
              <IconButton
                icon={Pencil}
                accessibilityLabel="Editar lista"
                onPress={() => router.push(`/lists/${list.id}/edit`)}
              />
            </>
          ) : null}
          {list.is_public ? (
            <IconButton
              icon={ShareIcon}
              accessibilityLabel="Compartir lista"
              onPress={() => {
                track('list_shared', { list_id: list.id, is_ranked: list.is_ranked });
                const url = listWebUrl(list.id);
                void Share.share({ message: `${list.title} en ${APP_NAME}\n${url}`, url });
              }}
            />
          ) : null}
          {isOwner ? (
            <IconButton
              icon={Trash2}
              accessibilityLabel="Eliminar lista"
              onPress={() => setConfirmingDelete(true)}
            />
          ) : null}
        </View>
      </View>

      <FlatList
        data={list.items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="headline" accessibilityRole="header">
              {list.title}
            </Text>
            <Text variant="bodySmall" tone="textMuted" tabular>
              {meta}
            </Text>
            {isOwner && count > 1 ? (
              <Text variant="label" tone="textMuted">
                Mantén presionado el ícono de la izquierda para arrastrar, o usa las flechas para
                subir y bajar.
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text variant="title">Todavía sin lugares</Text>
            <Text variant="bodySmall" tone="textMuted">
              {isOwner
                ? 'Agrega los lugares que quieras incluir en esta lista.'
                : 'Esta lista todavía no tiene lugares.'}
            </Text>
            {isOwner ? (
              <View style={styles.ctaRow}>
                <Button
                  label="Agregar lugar"
                  icon={Plus}
                  variant="outline"
                  onPress={() => setAddSheetOpen(true)}
                />
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item, index }) =>
          isOwner ? (
            <ReorderableListItem
              item={item}
              index={index}
              total={count}
              isRanked={list.is_ranked}
              first={index === 0}
              onOpenPlace={(slug) => router.push(`/place/${slug}`)}
              onMoveTo={(targetIndex) => handleMove(item.id, targetIndex)}
              onRemove={() => removeItem.mutate(item.id)}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              disabled={!item.place?.slug}
              onPress={() => item.place?.slug && router.push(`/place/${item.place.slug}`)}
              android_ripple={{ color: c.pressed }}
              style={({ pressed }) => [
                styles.readOnlyRow,
                index > 0 && { borderTopWidth: 1, borderTopColor: c.line },
                pressed && { backgroundColor: c.pressed },
              ]}
            >
              {list.is_ranked ? (
                <Text variant="title" tabular style={styles.readOnlyRank}>
                  {`#${index + 1}`}
                </Text>
              ) : null}
              <View style={styles.readOnlyText}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {item.place?.name ?? 'Lugar'}
                </Text>
                {item.place ? (
                  <Text variant="label" tone="textMuted" numberOfLines={1}>
                    {placeMeta(item.place.kind, item.place.service_modes, item.place.area?.name)}
                  </Text>
                ) : null}
                {item.note ? (
                  <Text variant="bodySmall" tone="textMuted" numberOfLines={2}>
                    {item.note}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          )
        }
      />

      <AddPlaceToListSheet
        visible={addSheetOpen}
        listId={list.id}
        existingPlaceIds={existingPlaceIds}
        onClose={() => setAddSheetOpen(false)}
      />

      <ConfirmDialog
        visible={confirmingDelete}
        title="¿Eliminar esta lista?"
        message={`Se borrará «${list.title}». Los lugares seguirán en el catálogo.`}
        confirmLabel="Eliminar"
        destructive
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() => {
          setConfirmingDelete(false);
          deleteList.mutate(list.id, {
            onSuccess: () => router.replace('/lists'),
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fallback: { paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.sm },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  header: { gap: space.xs, paddingBottom: space.lg },
  empty: { gap: space.sm, paddingVertical: space.lg },
  ctaRow: { flexDirection: 'row', paddingTop: space.xs },
  readOnlyRow: {
    minHeight: touchTarget + space.md,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  readOnlyRank: { minWidth: 32 },
  readOnlyText: { flex: 1, gap: space.xxs },
});
