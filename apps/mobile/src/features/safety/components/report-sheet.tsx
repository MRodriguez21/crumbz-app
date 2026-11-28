import {
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
  SUPPORT_EMAIL,
  reportCreateSchema,
  type ReportReasonKey,
  type ReportTarget,
} from '@crumbz/shared';
import { CheckCircle2 } from 'lucide-react-native';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ChoiceList } from '@/components/choice-list';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { radius, space, useColors } from '@/theme';

import { useCreateReport } from '../queries';

const TARGET_TITLES: Record<ReportTarget, string> = {
  place: 'Reportar lugar',
  post: 'Reportar visita',
  profile: 'Reportar perfil',
  photo: 'Reportar foto',
  dish: 'Reportar plato',
};

const REASON_CHOICES = REPORT_REASONS.map((r) => ({
  value: r.key,
  label: r.label,
}));

type Props = {
  visible: boolean;
  targetType: ReportTarget;
  targetId: string;
  targetLabel: string;
  onClose: () => void;
};

/** Bottom sheet to submit a structured moderation report against a place, visit or profile. */
export function ReportSheet({ visible, targetType, targetId, targetLabel, onClose }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const createReport = useCreateReport();
  const [category, setCategory] = useState<ReportReasonKey | null>(null);
  const [details, setDetails] = useState('');
  const [categoryError, setCategoryError] = useState<string | undefined>();
  const [detailsError, setDetailsError] = useState<string | undefined>();
  const [submitted, setSubmitted] = useState(false);

  const handleClose = () => {
    setCategory(null);
    setDetails('');
    setCategoryError(undefined);
    setDetailsError(undefined);
    setSubmitted(false);
    createReport.reset();
    onClose();
  };

  const submit = () => {
    setCategoryError(undefined);
    setDetailsError(undefined);
    const parsed = reportCreateSchema.safeParse({
      targetType,
      targetId,
      category,
      details,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'category') setCategoryError(issue.message);
        if (issue.path[0] === 'details') setDetailsError(issue.message);
      }
      return;
    }
    createReport.mutate(parsed.data, {
      onSuccess: () => setSubmitted(true),
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={[styles.backdrop, { backgroundColor: c.scrim }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { backgroundColor: c.surfaceRaised, paddingBottom: Math.max(insets.bottom, space.lg) },
          ]}
        >
          {submitted ? (
            <View style={styles.done}>
              <CheckCircle2 size={32} color={c.proof} strokeWidth={2} />
              <Text variant="title" accessibilityRole="header">
                Reporte enviado
              </Text>
              <Text variant="body" tone="textMuted">
                Gracias por avisar. Revisaremos tu reporte pronto.
              </Text>
              <Text variant="label" tone="textMuted">
                {`Si necesitas ayuda directa, escríbenos a ${SUPPORT_EMAIL}.`}
              </Text>
              <View style={styles.actions}>
                <Button label="Listo" variant="inverse" onPress={handleClose} />
              </View>
            </View>
          ) : (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.form}
            >
              <View style={styles.header}>
                <Text variant="title" accessibilityRole="header">
                  {TARGET_TITLES[targetType]}
                </Text>
                <Text variant="bodySmall" tone="textMuted" numberOfLines={2}>
                  {targetLabel}
                </Text>
              </View>

              <ChoiceList
                label="Motivo"
                choices={REASON_CHOICES}
                value={category}
                onChange={(v) => {
                  setCategory(v);
                  setCategoryError(undefined);
                }}
                error={categoryError}
              />

              <TextField
                label={category === 'other' ? '¿Qué pasó?' : 'Detalles (opcional)'}
                placeholder="Ej. El local cerró o la reseña es publicidad"
                multiline
                minLines={2}
                maxLength={REPORT_DETAILS_MAX}
                counter={`${details.length}/${REPORT_DETAILS_MAX}`}
                value={details}
                onChangeText={(text) => {
                  setDetails(text);
                  setDetailsError(undefined);
                }}
                error={detailsError}
              />

              {createReport.error ? (
                <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
                  {createReport.error.message}
                </Text>
              ) : null}

              <View style={styles.actions}>
                <Button label="Cancelar" variant="outline" onPress={handleClose} />
                <Button
                  label="Enviar reporte"
                  variant="inverse"
                  loading={createReport.isPending}
                  onPress={submit}
                />
              </View>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: space.lg,
  },
  form: {
    paddingHorizontal: space.lg,
    gap: space.lg,
  },
  header: { gap: space.xxs },
  done: {
    paddingHorizontal: space.lg,
    gap: space.md,
  },
  actions: {
    flexDirection: 'row',
    gap: space.sm,
    paddingTop: space.xs,
  },
});
