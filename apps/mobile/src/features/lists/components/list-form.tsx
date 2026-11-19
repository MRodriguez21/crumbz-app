import { LIST_TITLE_MAX, listWriteSchema, type ListWriteInput } from '@crumbz/shared';
import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ChoiceList } from '@/components/choice-list';
import { SelectSheet } from '@/components/select-sheet';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { useTags } from '@/features/places/queries';
import { space, touchTarget, useColors } from '@/theme';

type Props = {
  heading: string;
  subtitle?: string;
  submitLabel: string;
  initial?: {
    title: string;
    tagId: number | null;
    isRanked: boolean;
    isPublic: boolean;
  };
  busy?: boolean;
  serverError?: string;
  onSubmit: (values: ListWriteInput) => void;
};

/** Create or edit a personal place list. Follows the flat hairline form rules in DESIGN.md. */
export function ListForm({
  heading,
  subtitle,
  submitLabel,
  initial,
  busy,
  serverError,
  onSubmit,
}: Props) {
  const c = useColors();
  const { data: tags } = useTags();

  const [title, setTitle] = useState(initial?.title ?? '');
  const [tagId, setTagId] = useState<number | null>(initial?.tagId ?? null);
  const [isRanked, setIsRanked] = useState<'ranked' | 'unranked'>(
    (initial?.isRanked ?? true) ? 'ranked' : 'unranked',
  );
  const [visibility, setVisibility] = useState<'public' | 'private'>(
    (initial?.isPublic ?? true) ? 'public' : 'private',
  );
  const [tagSheetOpen, setTagSheetOpen] = useState(false);
  const [titleError, setTitleError] = useState<string>();

  const tagName = tags?.find((t) => t.id === tagId)?.name;

  const handleSubmit = () => {
    setTitleError(undefined);
    const parsed = listWriteSchema.safeParse({
      title,
      tagId,
      isRanked: isRanked === 'ranked',
      isPublic: visibility === 'public',
    });
    if (!parsed.success) {
      setTitleError(parsed.error.issues[0]?.message ?? 'Revisa los datos de la lista.');
      return;
    }
    onSubmit(parsed.data);
  };

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text variant="headline" accessibilityRole="header">
            {heading}
          </Text>
          {subtitle ? (
            <Text variant="bodySmall" tone="textMuted">
              {subtitle}
            </Text>
          ) : null}
        </View>

        <TextField
          label="Nombre de la lista"
          placeholder="Ej. Mi top de hamburguesas"
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            if (titleError) setTitleError(undefined);
          }}
          maxLength={LIST_TITLE_MAX}
          counter={`${title.trim().length}/${LIST_TITLE_MAX}`}
          error={titleError}
        />

        <View style={styles.fieldGroup}>
          <Text variant="labelStrong">Categoría (opcional)</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Categoría: ${tagName ?? 'Todas las categorías'}`}
            onPress={() => setTagSheetOpen(true)}
            android_ripple={{ color: c.pressed }}
            style={({ pressed }) => [
              styles.selectorRow,
              { borderColor: c.line },
              pressed && { backgroundColor: c.pressed },
            ]}
          >
            <Text variant="body" tone={tagName ? 'text' : 'textMuted'} style={styles.selectorText}>
              {tagName ?? 'Sin categoría específica'}
            </Text>
            <ChevronDown size={18} color={c.textMuted} strokeWidth={2} />
          </Pressable>
        </View>

        <ChoiceList
          label="Formato"
          value={isRanked}
          onChange={setIsRanked}
          choices={[
            {
              value: 'ranked',
              label: 'Ranking ordenado (#1, #2, #3…)',
              description: 'Para tu top personal, del favorito hacia abajo.',
            },
            {
              value: 'unranked',
              label: 'Lista sin numerar',
              description: 'Para rutas, zonas o recomendaciones sin puesto.',
            },
          ]}
        />

        <ChoiceList
          label="Visibilidad"
          value={visibility}
          onChange={setVisibility}
          choices={[
            {
              value: 'public',
              label: 'Pública',
              description: 'Visible en tu perfil y lista para compartir.',
            },
            {
              value: 'private',
              label: 'Privada',
              description: 'Solo tú puedes verla.',
            },
          ]}
        />

        {serverError ? (
          <Text variant="bodySmall" tone="danger" accessibilityLiveRegion="polite">
            {serverError}
          </Text>
        ) : null}

        <View style={styles.submitRow}>
          <Button
            label={busy ? 'Guardando…' : submitLabel}
            variant="inverse"
            disabled={busy}
            onPress={handleSubmit}
          />
        </View>
      </ScrollView>

      <SelectSheet
        visible={tagSheetOpen}
        title="Categoría"
        value={tagId}
        options={[
          { value: null, label: 'Sin categoría específica' },
          ...(tags ?? []).map((t) => ({ value: t.id as number | null, label: t.name })),
        ]}
        onSelect={setTagId}
        onClose={() => setTagSheetOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xl },
  header: { gap: space.xs },
  fieldGroup: { gap: space.xs },
  selectorRow: {
    minHeight: touchTarget,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingVertical: space.sm,
  },
  selectorText: { flex: 1 },
  submitRow: { flexDirection: 'row', paddingTop: space.sm },
});
