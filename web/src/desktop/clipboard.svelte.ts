import type { Carried } from "../lib/carry";

/** What was cut or copied, for all the windows. */
class Clipboard {
  held = $state.raw<Carried & { isCut: boolean }>();

  /** Whether this was cut, and waits to be pasted. */
  hasCut(path: string): boolean {
    return this.#cut.has(path);
  }

  #cut = $derived(new Set(this.held?.isCut ? this.held.paths : []));
}

export const clipboard = new Clipboard();
