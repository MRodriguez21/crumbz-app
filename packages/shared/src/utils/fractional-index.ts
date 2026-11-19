export const POSITION_STEP = 1024;
export const MIN_POSITION_GAP = 1e-9;

/**
 * Computes a fractional position strictly between `prev` and `next` (matches `move_list_item`
 * in Postgres). Flags `needsRenormalize` when floating-point precision between neighbors is spent.
 */
export function positionBetween(
  prev: number | null,
  next: number | null,
): { position: number; needsRenormalize: boolean } {
  if (prev === null && next === null) {
    return { position: POSITION_STEP, needsRenormalize: false };
  }
  if (prev === null && next !== null) {
    const position = next > 0 ? next / 2 : next - POSITION_STEP;
    const needsRenormalize = next > 0 && (position >= next || position <= 0);
    return { position, needsRenormalize };
  }
  if (prev !== null && next === null) {
    return { position: prev + POSITION_STEP, needsRenormalize: false };
  }
  const position = (prev! + next!) / 2;
  const needsRenormalize =
    Math.abs(next! - prev!) < MIN_POSITION_GAP || position <= prev! || position >= next!;
  return { position, needsRenormalize };
}

/**
 * Moves `itemId` to `toIndex` in an ordered list, updating only the moved item's position
 * (or renormalizing all items to multiples of 1024 when the gap is exhausted).
 * Returns the new ordered list plus `prevId` and `nextId` for the `move_list_item` RPC.
 */
export function moveItemInOrder<T extends { id: string; position: number }>(
  items: readonly T[],
  itemId: string,
  toIndex: number,
): { items: T[]; prevId: string | null; nextId: string | null; moved: boolean } {
  const fromIndex = items.findIndex((i) => i.id === itemId);
  const clampedTarget = Math.max(0, Math.min(toIndex, items.length - 1));
  if (fromIndex === -1 || fromIndex === clampedTarget || items.length < 2) {
    return { items: [...items], prevId: null, nextId: null, moved: false };
  }

  const nextItems = [...items];
  const [movedItem] = nextItems.splice(fromIndex, 1);
  if (!movedItem) {
    return { items: [...items], prevId: null, nextId: null, moved: false };
  }
  nextItems.splice(clampedTarget, 0, movedItem);

  const prev = clampedTarget > 0 ? (nextItems[clampedTarget - 1] ?? null) : null;
  const next =
    clampedTarget < nextItems.length - 1 ? (nextItems[clampedTarget + 1] ?? null) : null;

  const { position, needsRenormalize } = positionBetween(
    prev ? prev.position : null,
    next ? next.position : null,
  );

  const updated = needsRenormalize
    ? nextItems.map((item, idx) => ({ ...item, position: (idx + 1) * POSITION_STEP }))
    : nextItems.map((item, idx) => (idx === clampedTarget ? { ...item, position } : item));

  return {
    items: updated,
    prevId: prev ? prev.id : null,
    nextId: next ? next.id : null,
    moved: true,
  };
}
