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

type Named = { name: string } | undefined;

/** The same things, when the entries were loaded again and others came or went. */
export function follow(selection: Selection, before: Named[], after: Named[]): Selection {
  if (selection.cursor < 0 && selection.chosen.size === 0) return selection;
  let places: Map<string, number> | undefined;
  const find = (index: number): number | undefined => {
    const name = before[index]?.name;
    if (name === undefined || after[index]?.name === name) return index < after.length ? index : undefined;
    places ??= new Map(after.flatMap((entry, i) => (entry ? [[entry.name, i] as const] : [])));
    return places.get(name);
  };
  const last = after.length - 1;
  const chosen = new Set([...selection.chosen].map(find).filter((index) => index !== undefined));
  const cursor = find(selection.cursor) ?? Math.min(selection.cursor, last);
  return { chosen, cursor, anchor: find(selection.anchor) ?? Math.max(0, Math.min(selection.anchor, last)) };
}

function between(first: number, last: number): Set<number> {
  return new Set(Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i));
}
