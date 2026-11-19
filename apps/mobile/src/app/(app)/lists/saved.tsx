import { router } from 'expo-router';
import { ArrowLeft, Bookmark, ChevronLeft } from 'lucide-react-native';
import { FlatList, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { useSavedPlaces, useToggleSavePlace } from '@/features/lists/queries';
import { placeMeta } from '@/features/places/components/place-row';
import { space, touchTarget, useColors } from '@/theme';

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;

/** Private "Quiero ir" screen: all places the user bookmarked to try later. */
export default function SavedPlacesScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data: saves, isPending, isError, refetch } = useSavedPlaces();
  const toggleSave = useToggleSavePlace();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/lists'));

  const count = saves?.length ?? 0;

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.appBar}>
        <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
      </View>

      <FlatList
        data={saves ?? []}
        keyExtractor={(s) => s.place_id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="headline" accessibilityRole="header">
              Quiero ir
            </Text>
            <Text variant="bodySmall" tone="textMuted" tabular>
              {`Privada · ${count === 1 ? '1 lugar guardado' : `${count} lugares guardados`}`}
            </Text>
          </View>
        }
        ListEmptyComponent={
          isPending ? (
            <Text variant="bodySmall" tone="textMuted" style={styles.empty}>
              Cargando lugares guardados…
            </Text>
          ) : isError ? (
            <Pressable accessibilityRole="button" onPress={() => refetch()} style={styles.empty}>
              <Text variant="bodySmall" tone="danger">
                No pudimos cargar tu lista. Toca para reintentar.
              </Text>
            </Pressable>
          ) : (
            <View style={styles.empty}>
              <Text variant="title">Nada guardado todavía</Text>
              <Text variant="bodySmall" tone="textMuted">
                Toca el marcador arriba a la derecha en la página de cualquier lugar para guardarlo
                aquí.
              </Text>
            </View>
          )
        }
        renderItem={({ item, index }) => {
          const place = item.place;
          const name = place?.name ?? 'Lugar';
          const meta = place ? placeMeta(place.kind, place.service_modes, place.area?.name) : '';

          return (
            <View style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={meta ? `${name}, ${meta}` : name}
                disabled={!place?.slug}
                onPress={() => place?.slug && router.push(`/place/${place.slug}`)}
                android_ripple={{ color: c.pressed }}
                style={({ pressed }) => [styles.rowMain, pressed && { backgroundColor: c.pressed }]}
              >
                <Text variant="bodyStrong" numberOfLines={1}>
                  {name}
                </Text>
                {meta ? (
                  <Text variant="label" tone="textMuted" numberOfLines={1}>
                    {meta}
                  </Text>
                ) : null}
              </Pressable>

              <IconButton
                icon={Bookmark}
                active
                accessibilityLabel={`Quitar ${name} de quiero ir`}
                onPress={() => toggleSave.mutate({ id: item.place_id, currentlySaved: true })}
              />
            </View>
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
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  header: { gap: space.xs, paddingBottom: space.lg },
  row: {
    minHeight: touchTarget + space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  rowMain: {
    flex: 1,
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingVertical: space.sm,
    gap: space.xxs,
  },
  empty: { gap: space.xs, paddingVertical: space.lg },
});
