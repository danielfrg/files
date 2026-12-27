// What is chosen in a folder, by position.

export type Selection = {
  chosen: Set<number>;
  /** Where a range starts. */
  anchor: number;
  /** Where the keyboard is. -1 when nowhere. */
  cursor: number;
};

export const none: Selection = { chosen: new Set(), anchor: 0, cursor: -1 };

export function choose(selection: Selection, index: number, how: { toggle?: boolean; range?: boolean } = {}): Selection {
  if (how.range) {
    const first = Math.min(selection.anchor, index);
    const last = Math.max(selection.anchor, index);
    return { ...selection, chosen: between(first, last), cursor: index };
  }
  if (how.toggle) {
    const chosen = new Set(selection.chosen);
    if (!chosen.delete(index)) chosen.add(index);
    return { chosen, anchor: index, cursor: index };
  }
  return { chosen: new Set([index]), anchor: index, cursor: index };
}

export function all(selection: Selection, total: number): Selection {
  return { ...selection, chosen: between(0, total - 1) };
}

/** What a menu is for: what is chosen, unless it was opened on something else. `index` is undefined next to everything. */
export function forMenu(selection: Selection, index: number | undefined): Selection {
  if (index === undefined) return none;
  return selection.chosen.has(index) ? selection : choose(selection, index);
}

/** Nothing is chosen, and the keyboard stays where it is. */
export function clear(selection: Selection): Selection {
  return { ...selection, chosen: new Set() };
}

/**
 * The same things, when the entries were loaded again and others came or went. Nothing stays chosen when one of them
 * can't be told: the wrong one could be deleted.
 */
export function follow<T>(
  selection: Selection,
  before: (T | undefined)[],
  after: (T | undefined)[],
  key: (entry: T) => string = (entry) => (entry as { name: string }).name,
): Selection {
  // More of the same ones came.
  if (before[0] !== undefined && before[0] === after[0]) return selection;
  if (selection.cursor < 0 && selection.chosen.size === 0) return selection;
  const places = new Map(after.flatMap((entry, i) => (entry ? [[key(entry), i] as const] : [])));
  const find = (index: number): number | undefined => {
    const entry = before[index];
    return entry && places.get(key(entry));
  };
  const last = after.length - 1;
  const isPartial = places.size < after.length;
  const found = [...selection.chosen].map((index) => ({ isKnown: before[index] !== undefined, place: find(index) }));
  const isSure = found.every(({ isKnown, place }) => isKnown && (place !== undefined || !isPartial));
  const chosen = new Set(isSure ? found.flatMap(({ place }) => place ?? []) : []);
  return {
    chosen,
    cursor: find(selection.cursor) ?? Math.min(selection.cursor, last),
    anchor: find(selection.anchor) ?? Math.max(0, Math.min(selection.anchor, last)),
  };
}

function between(first: number, last: number): Set<number> {
  return new Set(Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i));
}
