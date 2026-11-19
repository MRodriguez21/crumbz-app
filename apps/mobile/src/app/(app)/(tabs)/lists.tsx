import { router } from 'expo-router';
import { Bookmark, ChevronRight, Plus } from 'lucide-react-native';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { useMyLists, useSavedPlaces, type MyListSummary } from '@/features/lists/queries';
import { space, touchTarget, useColors } from '@/theme';

/**
 * Lists tab: "Quiero ir" (private saved places) pinned at the top, followed by the user's
 * personal place rankings and lists.
 */
export default function ListsScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data: saves } = useSavedPlaces();
  const { data: lists, isPending, isError, refetch } = useMyLists();

  const savedCount = saves?.length ?? 0;

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text variant="headline" accessibilityRole="header">
          Listas
        </Text>
        <IconButton
          icon={Plus}
          accessibilityLabel="Crear lista"
          onPress={() => router.push('/lists/new')}
        />
      </View>

      <FlatList
        data={lists ?? []}
        keyExtractor={(l) => l.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Quiero ir, privada, ${
                savedCount === 1 ? '1 lugar' : `${savedCount} lugares`
              }`}
              onPress={() => router.push('/lists/saved')}
              android_ripple={{ color: c.pressed }}
              style={({ pressed }) => [
                styles.savedRow,
                { borderTopColor: c.line, borderBottomColor: c.line },
                pressed && { backgroundColor: c.pressed },
              ]}
            >
              <Bookmark
                size={20}
                color={c.text}
                strokeWidth={2}
                fill={savedCount > 0 ? c.text : 'transparent'}
              />
              <View style={styles.rowText}>
                <Text variant="bodyStrong">Quiero ir</Text>
                <Text variant="label" tone="textMuted" tabular>
                  {`Privada · ${savedCount === 1 ? '1 lugar guardado' : `${savedCount} lugares guardados`}`}
                </Text>
              </View>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>

            <Text variant="title" accessibilityRole="header" style={styles.sectionTitle}>
              Mis listas
            </Text>
          </View>
        }
        ListEmptyComponent={
          isPending ? (
            <Text variant="bodySmall" tone="textMuted" style={styles.empty}>
              Cargando tus listas…
            </Text>
          ) : isError ? (
            <Pressable accessibilityRole="button" onPress={() => refetch()} style={styles.empty}>
              <Text variant="bodySmall" tone="danger">
                No pudimos cargar tus listas. Toca para reintentar.
              </Text>
            </Pressable>
          ) : (
            <View style={styles.empty}>
              <Text variant="bodyStrong">Arma tu propio top</Text>
              <Text variant="bodySmall" tone="textMuted">
                Ordena tus lugares favoritos por categoría o guarda una ruta para compartir.
              </Text>
              <View style={styles.ctaRow}>
                <Button
                  label="Crear mi primera lista"
                  icon={Plus}
                  variant="outline"
                  onPress={() => router.push('/lists/new')}
                />
              </View>
            </View>
          )
        }
        renderItem={({ item, index }) => (
          <ListRow
            list={item}
            first={index === 0}
            onPress={() => router.push(`/lists/${item.id}`)}
          />
        )}
      />
    </View>
  );
}

function ListRow({
  list,
  first,
  onPress,
}: {
  list: MyListSummary;
  first: boolean;
  onPress: () => void;
}) {
  const c = useColors();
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
      accessibilityRole="button"
      accessibilityLabel={`${list.title}, ${meta}`}
      onPress={onPress}
      android_ripple={{ color: c.pressed }}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: 1, borderTopColor: c.line },
        pressed && { backgroundColor: c.pressed },
      ]}
    >
      <View style={styles.rowText}>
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
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: space.lg,
    paddingRight: space.xs,
    paddingTop: space.sm,
  },
  list: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  headerBlock: { paddingTop: space.md, gap: space.lg },
  savedRow: {
    minHeight: touchTarget + space.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  sectionTitle: { paddingBottom: space.xs },
  row: {
    minHeight: touchTarget + space.md,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  rowText: { flex: 1, gap: space.xxs },
  empty: { gap: space.sm, paddingVertical: space.md },
  ctaRow: { flexDirection: 'row', paddingTop: space.xs },
});
