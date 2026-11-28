import { router } from 'expo-router';
import { ArrowLeft, ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { PersonRow } from '@/features/social/components/person-row';
import { useSearchProfiles, useToggleFollow, type PersonSummary } from '@/features/social/queries';
import { space, useColors } from '@/theme';

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;

/** Discover and search people by username or display name to follow them. */
export default function PeopleScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [input, setInput] = useState('');
  const { data: people, isPending, isError, refetch } = useSearchProfiles(input);
  const toggleFollow = useToggleFollow();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const handleToggle = (p: PersonSummary) => {
    toggleFollow.mutate({
      targetUserId: p.id,
      targetUsername: p.username,
      currentlyFollowing: p.is_following,
    });
  };

  const searching = input.trim().length >= 2;

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.appBar}>
        <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
      </View>

      <View style={styles.top}>
        <Text variant="headline" accessibilityRole="header">
          Personas
        </Text>
        <TextField
          label="Buscar por nombre o usuario"
          placeholder="Ej. @maria o María"
          value={input}
          onChangeText={setInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <FlatList
        data={people ?? []}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          (people?.length ?? 0) > 0 ? (
            <Text variant="labelStrong" tone="textMuted" style={styles.sectionLabel}>
              {searching ? 'Resultados' : 'Personas en crumbz'}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          isPending ? (
            <View style={styles.center}>
              <ActivityIndicator color={c.textMuted} />
            </View>
          ) : isError ? (
            <Pressable accessibilityRole="button" onPress={() => refetch()} style={styles.empty}>
              <Text variant="bodySmall" tone="danger">
                No pudimos buscar personas. Toca para reintentar.
              </Text>
            </Pressable>
          ) : (
            <View style={styles.empty}>
              <Text variant="title">
                {searching ? 'No encontramos a nadie' : 'Todavía no hay otras cuentas'}
              </Text>
              <Text variant="bodySmall" tone="textMuted">
                {searching
                  ? 'Prueba con otro nombre o usuario.'
                  : 'Cuando se sumen más personas, aparecerán aquí para que puedas seguirlas.'}
              </Text>
            </View>
          )
        }
        renderItem={({ item, index }) => (
          <PersonRow
            person={item}
            first={index === 0}
            busy={toggleFollow.isPending}
            onOpen={(u) => router.push(`/user/${u}`)}
            onToggleFollow={handleToggle}
          />
        )}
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
  top: { paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.md },
  sectionLabel: { paddingTop: space.xs, paddingBottom: space.xs },
  list: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  center: { paddingVertical: space.xl, alignItems: 'center' },
  empty: { gap: space.xs, paddingVertical: space.lg },
});
