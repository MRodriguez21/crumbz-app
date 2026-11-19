import { z } from 'zod';

export const LIST_TITLE_MIN = 1;
export const LIST_TITLE_MAX = 80;
export const LIST_NOTE_MAX = 280;
export const LIST_ITEMS_MAX = 100;
export const LISTS_PER_USER_MAX = 50;
export const RANKING_MIN_RATERS = 3;

/** Create or edit a personal list of places. Mirrors the checks in check_list_write(). */
export const listWriteSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(LIST_TITLE_MIN, 'Ponle un nombre a tu lista.')
      .max(LIST_TITLE_MAX, `Usa máximo ${LIST_TITLE_MAX} caracteres.`),
    tagId: z.number().int().positive().nullable(),
    isRanked: z.boolean(),
    isPublic: z.boolean(),
  })
  .strict();

export type ListWriteFormInput = z.input<typeof listWriteSchema>;
export type ListWriteInput = z.output<typeof listWriteSchema>;

/** Optional short note on a list item ("pide la de queso de mano"). */
export const listItemNoteSchema = z
  .string()
  .trim()
  .max(LIST_NOTE_MAX, `Usa máximo ${LIST_NOTE_MAX} caracteres.`)
  .transform((s) => (s.length === 0 ? null : s));
