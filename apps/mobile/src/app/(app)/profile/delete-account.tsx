import { SUPPORT_EMAIL, matchesUsernameConfirmation } from '@crumbz/shared';
import { router } from 'expo-router';
import { ArrowLeft, ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { useMyProfile } from '@/features/profile/queries';
import { useDeleteAccount } from '@/features/safety/queries';
import { space, touchTarget, useColors } from '@/theme';

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;

const DELETED_ITEMS = [
  'Tu perfil, foto de avatar y acceso a crumbz.',
  'Todas tus visitas, puntajes, reseñas y fotos subidas.',
  'Tus listas, «Quiero ir», me gusta, seguidores y cuentas bloqueadas.',
] as const;

/** Permanent in-app account deletion (Apple App Store & Google Play requirement). */
export default function DeleteAccountScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data: profile } = useMyProfile();
  const deleteAccount = useDeleteAccount();
  const [confirmation, setConfirmation] = useState('');
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);

  if (!profile) return null;

  const canDelete = matchesUsernameConfirmation(confirmation, profile.username);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.appBar}>
        <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
        <Text variant="title" accessibilityRole="header">
          Eliminar cuenta
        </Text>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
      >
        <View style={styles.intro}>
          <Text variant="headline" accessibilityRole="header">
            ¿Seguro que quieres eliminar tu cuenta?
          </Text>
          <Text variant="body" tone="textMuted">
            Esta acción es permanente y no se puede deshacer.
          </Text>
        </View>

        <View style={styles.section}>
          <Text variant="title" accessibilityRole="header">
            Qué se borra de inmediato
          </Text>
          <View style={[styles.list, { borderBottomColor: c.line }]}>
            {DELETED_ITEMS.map((item) => (
              <View key={item} style={[styles.itemRow, { borderTopColor: c.line }]}>
                <Text variant="body">{item}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text variant="title" accessibilityRole="header">
            Qué permanece en el catálogo
          </Text>
          <Text variant="bodySmall" tone="textMuted">
            Los lugares y platos que ayudaste a registrar siguen disponibles para la comunidad, sin
            tu nombre ni vínculo con tu cuenta.
          </Text>
        </View>

        <TextField
          label={`Escribe @${profile.username} para confirmar`}
          placeholder={profile.username}
          autoCapitalize="none"
          autoCorrect={false}
          value={confirmation}
          onChangeText={setConfirmation}
          helper="Puedes escribirlo con o sin @"
        />

        {deleteAccount.error ? (
          <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
            {deleteAccount.error.message}
          </Text>
        ) : null}

        <View style={styles.actionRow}>
          <Button
            label="Eliminar cuenta para siempre"
            variant="danger"
            disabled={!canDelete}
            loading={deleteAccount.isPending}
            onPress={() => setConfirmDialogOpen(true)}
          />
        </View>

        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Escribir a soporte: ${SUPPORT_EMAIL}`}
          onPress={() =>
            Linking.openURL(
              `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Duda sobre eliminación de cuenta')}`,
            )
          }
          style={({ pressed }) => [styles.supportRow, pressed && { backgroundColor: c.pressed }]}
        >
          <Text variant="bodySmall" tone="textMuted">
            {`¿Tienes dudas antes de borrar tu cuenta? Escríbenos a ${SUPPORT_EMAIL}`}
          </Text>
        </Pressable>
      </ScrollView>

      <ConfirmDialog
        visible={confirmDialogOpen}
        title="¿Eliminar tu cuenta ahora?"
        message="Se borrarán tu perfil, visitas, fotos y listas de forma permanente."
        confirmLabel="Eliminar cuenta"
        destructive
        onCancel={() => setConfirmDialogOpen(false)}
        onConfirm={() => {
          setConfirmDialogOpen(false);
          deleteAccount.mutate();
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.xs,
  },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.xl },
  intro: { gap: space.xs },
  section: { gap: space.sm },
  list: { borderBottomWidth: 1 },
  itemRow: {
    borderTopWidth: 1,
    paddingVertical: space.md,
  },
  actionRow: { flexDirection: 'row' },
  supportRow: {
    minHeight: touchTarget,
    justifyContent: 'center',
  },
});
