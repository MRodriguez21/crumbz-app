import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ChevronLeft } from 'lucide-react-native';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { ListForm } from '@/features/lists/components/list-form';
import { useListDetail, useUpdateList } from '@/features/lists/queries';
import { space, useColors } from '@/theme';

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;

export default function EditListScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: list, isPending } = useListDetail(id);
  const updateList = useUpdateList(id ?? '');
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/lists/${id}`));

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.appBar}>
        <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
      </View>

      {isPending || !list ? (
        <View style={styles.center}>
          <ActivityIndicator color={c.textMuted} />
        </View>
      ) : (
        <ListForm
          heading="Editar lista"
          submitLabel="Guardar cambios"
          initial={{
            title: list.title,
            tagId: list.tag_id,
            isRanked: list.is_ranked,
            isPublic: list.is_public,
          }}
          busy={updateList.isPending}
          serverError={updateList.error?.message}
          onSubmit={(values) => {
            updateList.mutate(values, {
              onSuccess: () => back(),
            });
          }}
        />
      )}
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
