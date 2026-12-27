import { ApiError, listFolder } from "../../lib/api";
import type { Entry, Sort } from "../../lib/types";

const PART = 500;

/** The folder a window shows. A large one comes in parts, as they are needed. */
export class Folder {
  /** As many as the folder has. Those that didn't come yet are undefined. */
  entries = $state.raw<(Entry | undefined)[]>([]);
  status = $state<"loading" | "ready" | "failed">("loading");
  problem = $state.raw<ApiError>();

  #list: typeof listFolder;
  #asked: { path: string; sort: Sort; descending: boolean } = { path: "/", sort: "name", descending: false };
  /** Stops what was asked for the folder before. */
  #left = new AbortController();
  #parts = new Set<number>();

  constructor(list = listFolder) {
    this.#list = list;
  }

  open(path: string, sort: Sort, descending: boolean): void {
    this.#asked = { path, sort, descending };
    this.entries = [];
    this.status = "loading";
    this.refresh();
  }

  /** Asks again. What there is stays until the answer comes. */
  refresh(): void {
    this.close();
    this.#left = new AbortController();
    this.#parts = new Set();
    void this.#load(0, this.#left.signal);
  }

  /** Makes sure that these entries come. */
  need(first: number, last: number): void {
    if (this.status !== "ready") return;
    for (let part = Math.floor(first / PART); part <= Math.floor(last / PART); part++) {
      const isLoaded = this.entries[part * PART] !== undefined;
      if (part * PART < this.entries.length && !isLoaded) void this.#load(part, this.#left.signal);
    }
  }

  close(): void {
    this.#left.abort();
  }

  async #load(part: number, signal: AbortSignal): Promise<void> {
    if (this.#parts.has(part)) return;
    const parts = this.#parts;
    parts.add(part);
    const offset = part * PART;
    try {
      const { path, sort, descending } = this.#asked;
      const listing = await this.#list(path, { sort, descending, offset, limit: PART, signal });
      if (signal.aborted) return;
      if (part > 0 && listing.total !== this.entries.length) return this.refresh();
      const entries: (Entry | undefined)[] = part === 0 ? Array.from({ length: listing.total }) : [...this.entries];
      listing.entries.forEach((entry, i) => (entries[offset + i] = entry));
      this.entries = entries;
      this.problem = undefined;
      this.status = "ready";
    } catch (error) {
      if (signal.aborted) return;
      parts.delete(part);
      if (part > 0) return; // Asked for again when it is needed again.
      this.entries = [];
      this.problem = error instanceof ApiError ? error : new ApiError("failed", String(error));
      this.status = "failed";
    }
  }
}
