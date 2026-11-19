import { describe, expect, it } from 'vitest';

import { LIST_NOTE_MAX, LIST_TITLE_MAX, listItemNoteSchema, listWriteSchema } from './list';

describe('listWriteSchema', () => {
  it('trims the title and accepts a valid ranked public list', () => {
    const parsed = listWriteSchema.parse({
      title: '  Mis hamburguesas favoritas  ',
      tagId: 1,
      isRanked: true,
      isPublic: true,
    });
    expect(parsed).toEqual({
      title: 'Mis hamburguesas favoritas',
      tagId: 1,
      isRanked: true,
      isPublic: true,
    });
  });

  it('rejects an empty or whitespace-only title in Venezuelan Spanish', () => {
    const res = listWriteSchema.safeParse({
      title: '   ',
      tagId: null,
      isRanked: false,
      isPublic: false,
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0]?.message).toBe('Ponle un nombre a tu lista.');
    }
  });

  it('rejects titles over 80 characters', () => {
    const res = listWriteSchema.safeParse({
      title: 'a'.repeat(LIST_TITLE_MAX + 1),
      tagId: null,
      isRanked: true,
      isPublic: true,
    });
    expect(res.success).toBe(false);
  });
});

describe('listItemNoteSchema', () => {
  it('turns blank notes into null and trims non-empty notes', () => {
    expect(listItemNoteSchema.parse('   ')).toBeNull();
    expect(listItemNoteSchema.parse('  Pide la reina pepiada  ')).toBe('Pide la reina pepiada');
  });

  it('rejects notes over 280 characters', () => {
    const res = listItemNoteSchema.safeParse('x'.repeat(LIST_NOTE_MAX + 1));
    expect(res.success).toBe(false);
  });
});
