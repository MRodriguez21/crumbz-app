import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ChevronLeft } from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { ListForm } from '@/features/lists/components/list-form';
import { useCreateList } from '@/features/lists/queries';
import { space, useColors } from '@/theme';

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;

export default function NewListScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { placeId, placeName } = useLocalSearchParams<{ placeId?: string; placeName?: string }>();
  const createList = useCreateList();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/lists'));

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.appBar}>
        <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
      </View>

      <ListForm
        heading="Nueva lista"
        subtitle={
          placeName
            ? `Se creará con ${placeName} como primer lugar.`
            : 'Arma un ranking personal o guarda una ruta de lugares.'
        }
        submitLabel="Crear lista"
        busy={createList.isPending}
        serverError={createList.error?.message}
        onSubmit={(values) => {
          createList.mutate(
            { ...values, initialPlaceId: placeId },
            {
              onSuccess: (created) => {
                router.replace(`/lists/${created.id}`);
              },
            },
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
});
