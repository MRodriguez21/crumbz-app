import { z } from 'zod';

/** Mirrors the `report_target` Postgres enum. */
export const REPORT_TARGETS = ['post', 'photo', 'place', 'dish', 'profile'] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

/** Maximum stored length enforced by `check_report_write()`. */
export const REPORT_REASON_MAX = 500;
/** Maximum length for optional free-text details so `label + ': ' + details` always fits in 500 chars. */
export const REPORT_DETAILS_MAX = 380;

export const REPORT_REASON_KEYS = ['spam', 'fake', 'offensive', 'wrong_info', 'other'] as const;
export type ReportReasonKey = (typeof REPORT_REASON_KEYS)[number];

export interface ReportReasonOption {
  key: ReportReasonKey;
  label: string;
}

export const REPORT_REASONS: readonly ReportReasonOption[] = [
  { key: 'spam', label: 'Spam o publicidad engañosa' },
  { key: 'fake', label: 'Reseña falsa o publicidad sin avisar' },
  { key: 'offensive', label: 'Contenido ofensivo o acoso' },
  { key: 'wrong_info', label: 'Datos incorrectos o lugar cerrado' },
  { key: 'other', label: 'Otro motivo' },
] as const;

const REASON_LABELS: Record<ReportReasonKey, string> = {
  spam: 'Spam o publicidad engañosa',
  fake: 'Reseña falsa o publicidad sin avisar',
  offensive: 'Contenido ofensivo o acoso',
  wrong_info: 'Datos incorrectos o lugar cerrado',
  other: 'Otro motivo',
};

/** Formats the structured category + optional note into the `reports.reason` column value. */
export function formatReportReason(category: ReportReasonKey, details?: string | null): string {
  const label = REASON_LABELS[category];
  const trimmed = (details ?? '').trim();
  if (trimmed.length === 0) return label;
  return `${label}: ${trimmed}`.slice(0, REPORT_REASON_MAX);
}

/** Validates a user-submitted content report before sending to Postgres. */
export const reportCreateSchema = z
  .object({
    targetType: z.enum(REPORT_TARGETS),
    targetId: z.uuid(),
    category: z.enum(REPORT_REASON_KEYS, { error: 'Elige un motivo.' }),
    details: z
      .string()
      .trim()
      .max(REPORT_DETAILS_MAX, `Usa máximo ${REPORT_DETAILS_MAX} caracteres.`)
      .optional()
      .default(''),
  })
  .strict()
  .refine((v) => v.category !== 'other' || v.details.length > 0, {
    message: 'Cuéntanos brevemente qué pasó.',
    path: ['details'],
  })
  .transform((v) => ({
    targetType: v.targetType,
    targetId: v.targetId,
    category: v.category,
    reason: formatReportReason(v.category, v.details),
  }));

export type ReportCreateFormInput = z.input<typeof reportCreateSchema>;
export type ReportCreateInput = z.output<typeof reportCreateSchema>;

/** Checks whether the typed username confirmation matches the account's handle (optional leading `@`). */
export function matchesUsernameConfirmation(input: string, expectedUsername: string): boolean {
  const normalizedExpected = expectedUsername.trim().replace(/^@/, '').toLowerCase();
  if (normalizedExpected.length === 0) return false;
  const normalizedInput = input.trim().replace(/^@/, '').toLowerCase();
  return normalizedInput === normalizedExpected;
}
