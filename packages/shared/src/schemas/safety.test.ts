import { describe, expect, it } from 'vitest';

import {
  REPORT_DETAILS_MAX,
  REPORT_REASON_MAX,
  formatReportReason,
  matchesUsernameConfirmation,
  reportCreateSchema,
} from './safety';

const VALID_UUID = '0b7cf84e-b43d-4676-a97b-b4cd81062daa';

describe('reportCreateSchema', () => {
  it('formats a structured reason without extra details', () => {
    const parsed = reportCreateSchema.parse({
      targetType: 'place',
      targetId: VALID_UUID,
      category: 'wrong_info',
    });

    expect(parsed).toEqual({
      targetType: 'place',
      targetId: VALID_UUID,
      category: 'wrong_info',
      reason: 'Datos incorrectos o lugar cerrado',
    });
  });

  it('appends trimmed details to the selected category label', () => {
    const parsed = reportCreateSchema.parse({
      targetType: 'post',
      targetId: VALID_UUID,
      category: 'spam',
      details: '  Publicidad repetida del mismo local  ',
    });

    expect(parsed.reason).toBe('Spam o publicidad engañosa: Publicidad repetida del mismo local');
    expect(parsed.reason.length).toBeLessThanOrEqual(REPORT_REASON_MAX);
  });

  it('requires details when category is "other"', () => {
    const res = reportCreateSchema.safeParse({
      targetType: 'profile',
      targetId: VALID_UUID,
      category: 'other',
      details: '   ',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0]?.message).toBe('Cuéntanos brevemente qué pasó.');
    }
  });

  it('rejects details over REPORT_DETAILS_MAX', () => {
    const res = reportCreateSchema.safeParse({
      targetType: 'post',
      targetId: VALID_UUID,
      category: 'offensive',
      details: 'x'.repeat(REPORT_DETAILS_MAX + 1),
    });

    expect(res.success).toBe(false);
  });
});

describe('formatReportReason', () => {
  it('caps the combined string to REPORT_REASON_MAX', () => {
    const result = formatReportReason('other', 'a'.repeat(600));
    expect(result.length).toBe(REPORT_REASON_MAX);
  });
});

describe('matchesUsernameConfirmation', () => {
  it('accepts exact username with or without leading @ and regardless of case/spaces', () => {
    expect(matchesUsernameConfirmation('manuel.prueba', 'manuel.prueba')).toBe(true);
    expect(matchesUsernameConfirmation('  @MANUEL.PRUEBA  ', 'manuel.prueba')).toBe(true);
  });

  it('rejects empty or mismatched inputs', () => {
    expect(matchesUsernameConfirmation('', 'manuel.prueba')).toBe(false);
    expect(matchesUsernameConfirmation('manuel', 'manuel.prueba')).toBe(false);
    expect(matchesUsernameConfirmation('manuel.prueba', '')).toBe(false);
  });
});
