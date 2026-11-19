import { Check, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { placeMeta } from '@/features/places/components/place-row';
import { useCurrentCityId, useSearchPlaces } from '@/features/places/queries';
import { radius, space, touchTarget, useColors } from '@/theme';

import { useTogglePlaceInList } from '../queries';

type Props = {
  visible: boolean;
  listId: string;
  existingPlaceIds: Set<string>;
  onClose: () => void;
};

/** Search sheet to add places from the catalog into a personal list. */
export function AddPlaceToListSheet({ visible, listId, existingPlaceIds, onClose }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const cityId = useCurrentCityId();
  const [input, setInput] = useState('');
  const search = useSearchPlaces(input, cityId);
  const togglePlace = useTogglePlaceInList();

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
          <View style={styles.header}>
            <Text variant="title" accessibilityRole="header">
              Agregar lugar
            </Text>
            <IconButton icon={X} accessibilityLabel="Cerrar" onPress={onClose} />
          </View>

          <View style={styles.searchBox}>
            <TextField
              label="Buscar en Caracas"
              placeholder="Escribe el nombre del lugar"
              value={input}
              onChangeText={setInput}
              autoFocus
            />
          </View>

          <FlatList
            data={search.data ?? []}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              !search.enabled ? (
                <Text variant="bodySmall" tone="textMuted" style={styles.empty}>
                  Escribe al menos 2 letras para buscar lugares.
                </Text>
              ) : search.isPending || search.settling ? (
                <View style={styles.loading}>
                  <ActivityIndicator size="small" color={c.textMuted} />
                  <Text variant="bodySmall" tone="textMuted">
                    Buscando…
                  </Text>
                </View>
              ) : (
                <Text variant="bodySmall" tone="textMuted" style={styles.empty}>
                  No encontramos lugares con ese nombre.
                </Text>
              )
            }
            renderItem={({ item, index }) => {
              const inList = existingPlaceIds.has(item.id);
              const meta = placeMeta(item.kind, item.service_modes, item.area_name);
              return (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: inList }}
                  accessibilityLabel={`${item.name}, ${meta}`}
                  disabled={togglePlace.isPending}
                  onPress={() =>
                    togglePlace.mutate({
                      listId,
                      placeId: item.id,
                      currentlyInList: inList,
                    })
                  }
                  android_ripple={{ color: c.pressed }}
                  style={({ pressed }) => [
                    styles.row,
                    index > 0 && { borderTopWidth: 1, borderTopColor: c.line },
                    pressed && { backgroundColor: c.pressed },
                  ]}
                >
                  <View style={styles.rowText}>
                    <Text variant={inList ? 'bodyStrong' : 'body'} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {meta ? (
                      <Text variant="label" tone="textMuted" numberOfLines={1}>
                        {meta}
                      </Text>
                    ) : null}
                  </View>
                  {inList ? <Check size={20} color={c.text} strokeWidth={2.5} /> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    minHeight: '55%',
    maxHeight: '85%',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: space.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: space.lg,
    paddingRight: space.xs,
  },
  searchBox: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  list: { paddingHorizontal: space.lg, paddingBottom: space.lg },
  row: {
    minHeight: touchTarget + space.sm,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  rowText: { flex: 1, gap: space.xxs },
  empty: { paddingVertical: space.md },
  loading: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
});
