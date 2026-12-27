// What changed on the server, for the windows that show it.

export type Change = {
  /** What is in these isn't the same any more. */
  folders: string[];
  /** This has another path now. */
  moved?: { from: string; to: string };
  /** These went away or came back, with all that is in them. */
  paths?: string[];
  /** Something went to the trash, or came back. */
  trash?: boolean;
};

const listeners = new Set<(change: Change) => void>();

export function announce(change: Change): void {
  for (const listener of [...listeners]) listener(change);
}

/** Calls `listener` with every change, until the function it returns is called. */
export function listen(listener: (change: Change) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
