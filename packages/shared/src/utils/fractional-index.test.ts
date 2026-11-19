import { describe, expect, it } from 'vitest';

import { POSITION_STEP, moveItemInOrder, positionBetween } from './fractional-index';

describe('positionBetween', () => {
  it('places the first item at 1024', () => {
    expect(positionBetween(null, null)).toEqual({
      position: POSITION_STEP,
      needsRenormalize: false,
    });
  });

  it('halves the first position when inserting at the top', () => {
    expect(positionBetween(null, 1024)).toEqual({
      position: 512,
      needsRenormalize: false,
    });
  });

  it('adds 1024 when appending to the bottom', () => {
    expect(positionBetween(2048, null)).toEqual({
      position: 3072,
      needsRenormalize: false,
    });
  });

  it('takes the midpoint between two neighbors and flags renormalization when the gap is exhausted', () => {
    expect(positionBetween(1024, 2048)).toEqual({
      position: 1536,
      needsRenormalize: false,
    });
    expect(positionBetween(1024, 1024 + 1e-12).needsRenormalize).toBe(true);
  });
});

describe('moveItemInOrder', () => {
  const sample = [
    { id: 'a', position: 1024 },
    { id: 'b', position: 2048 },
    { id: 'c', position: 3072 },
  ];

  it('moves an item to the top and returns prevId=null, nextId=a', () => {
    const res = moveItemInOrder(sample, 'c', 0);
    expect(res.moved).toBe(true);
    expect(res.prevId).toBeNull();
    expect(res.nextId).toBe('a');
    expect(res.items.map((i) => i.id)).toEqual(['c', 'a', 'b']);
    expect(res.items[0]?.position).toBe(512);
  });

  it('moves an item between two items', () => {
    const res = moveItemInOrder(sample, 'a', 1);
    expect(res.moved).toBe(true);
    expect(res.prevId).toBe('b');
    expect(res.nextId).toBe('c');
    expect(res.items.map((i) => i.id)).toEqual(['b', 'a', 'c']);
    expect(res.items[1]?.position).toBe(2560);
  });

  it('moves an item to the bottom', () => {
    const res = moveItemInOrder(sample, 'a', 2);
    expect(res.moved).toBe(true);
    expect(res.prevId).toBe('c');
    expect(res.nextId).toBeNull();
    expect(res.items.map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(res.items[2]?.position).toBe(4096);
  });

  it('renormalizes when the gap between neighbors is exhausted', () => {
    const tight = [
      { id: 'a', position: 1024 },
      { id: 'b', position: 1024 + 1e-12 },
      { id: 'c', position: 2048 },
    ];
    const res = moveItemInOrder(tight, 'c', 1);
    expect(res.moved).toBe(true);
    expect(res.items.map((i) => i.position)).toEqual([1024, 2048, 3072]);
  });

  it('is a no-op when target index equals current index', () => {
    const res = moveItemInOrder(sample, 'b', 1);
    expect(res.moved).toBe(false);
    expect(res.items).toEqual(sample);
  });
});
