import { router } from 'expo-router';
import { Bookmark, Check, Plus } from 'lucide-react-native';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/text';
import { radius, space, touchTarget, useColors } from '@/theme';

import {
  useIsPlaceSaved,
  useMyLists,
  useTogglePlaceInList,
  useToggleSavePlace,
  type ListPlaceInfo,
} from '../queries';

type Props = {
  visible: boolean;
  place: ListPlaceInfo;
  onClose: () => void;
};

/**
 * Bottom sheet on a place page to toggle "Quiero ir" or add/remove the place in any of
 * the user's personal lists, or create a new list with this place pre-added.
 */
export function AddToListSheet({ visible, place, onClose }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const saved = useIsPlaceSaved(place.id);
  const toggleSave = useToggleSavePlace();
  const { data: lists, isPending } = useMyLists();
  const toggleInList = useTogglePlaceInList();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.backdrop, { backgroundColor: c.scrim }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { backgroundColor: c.surfaceRaised, paddingBottom: Math.max(insets.bottom, space.md) },
          ]}
        >
          <Text variant="title" accessibilityRole="header" style={styles.title}>
            Guardar lugar
          </Text>

          <ScrollView>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: saved }}
              accessibilityLabel="Quiero ir, lista privada"
              onPress={() =>
                toggleSave.mutate({ id: place.id, currentlySaved: saved, placeInfo: place })
              }
              android_ripple={{ color: c.pressed }}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.pressed }]}
            >
              <Bookmark
                size={20}
                color={c.text}
                strokeWidth={2}
                fill={saved ? c.text : 'transparent'}
              />
              <View style={styles.rowText}>
                <Text variant={saved ? 'bodyStrong' : 'body'}>Quiero ir</Text>
                <Text variant="label" tone="textMuted">
                  Privada · para lugares pendientes por probar
                </Text>
              </View>
              {saved ? <Check size={20} color={c.text} strokeWidth={2.5} /> : null}
            </Pressable>

            {isPending ? (
              <View style={[styles.row, { borderTopWidth: 1, borderTopColor: c.line }]}>
                <ActivityIndicator size="small" color={c.textMuted} />
                <Text variant="bodySmall" tone="textMuted">
                  Cargando tus listas…
                </Text>
              </View>
            ) : (
              (lists ?? []).map((list) => {
                const inList = list.items.some((i) => i.place_id === place.id);
                const count = list.items.length;
                const meta = [
                  list.is_ranked ? 'Ranking' : 'Lista',
                  list.tag?.name,
                  list.is_public ? 'Pública' : 'Privada',
                  `${count} ${count === 1 ? 'lugar' : 'lugares'}`,
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <Pressable
                    key={list.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: inList }}
                    accessibilityLabel={`${list.title}, ${meta}`}
                    disabled={toggleInList.isPending}
                    onPress={() =>
                      toggleInList.mutate({
                        listId: list.id,
                        placeId: place.id,
                        currentlyInList: inList,
                      })
                    }
                    android_ripple={{ color: c.pressed }}
                    style={({ pressed }) => [
                      styles.row,
                      { borderTopWidth: 1, borderTopColor: c.line },
                      pressed && { backgroundColor: c.pressed },
                    ]}
                  >
                    <View style={styles.rowText}>
                      <Text variant={inList ? 'bodyStrong' : 'body'} numberOfLines={1}>
                        {list.title}
                      </Text>
                      <Text variant="label" tone="textMuted" tabular numberOfLines={1}>
                        {meta}
                      </Text>
                    </View>
                    {inList ? <Check size={20} color={c.text} strokeWidth={2.5} /> : null}
                  </Pressable>
                );
              })
            )}

            {toggleInList.error ? (
              <Text variant="label" tone="danger" style={styles.error}>
                {toggleInList.error.message}
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Crear una lista nueva con este lugar"
              onPress={() => {
                onClose();
                router.push({
                  pathname: '/lists/new',
                  params: { placeId: place.id, placeName: place.name },
                });
              }}
              android_ripple={{ color: c.pressed }}
              style={({ pressed }) => [
                styles.row,
                { borderTopWidth: 1, borderTopColor: c.line },
                pressed && { backgroundColor: c.pressed },
              ]}
            >
              <Plus size={20} color={c.text} strokeWidth={2} />
              <Text variant="bodyStrong" style={styles.rowText}>
                Nueva lista con este lugar
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '75%',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: space.lg,
  },
  title: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  row: {
    minHeight: touchTarget + space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  rowText: { flex: 1, gap: space.xxs },
  error: { paddingHorizontal: space.lg, paddingVertical: space.xs },
});
