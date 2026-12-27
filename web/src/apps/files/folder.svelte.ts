import { ApiError, type ListOptions, listFolder } from "../../lib/api";
import type { Entry, Sort } from "../../lib/types";

type Listed<T> = { entries: T[]; total: number };
type List<T> = (path: string, options: ListOptions) => Promise<Listed<T>>;

const PART = 500;

/** The folder a window shows, or the trash. A large one comes in parts, as they are needed. */
export class Folder<T = Entry> {
  /** As many as the folder has. Those that didn't come yet are undefined. */
  entries = $state.raw<(T | undefined)[]>([]);
  status = $state<"loading" | "ready" | "failed">("loading");
  problem = $state.raw<ApiError>();

  #list: List<T>;
  #asked: { path: string; sort: Sort; descending: boolean } = { path: "/", sort: "name", descending: false };
  /** Stops what was asked for the folder before. */
  #left = new AbortController();
  #parts = new Map<number, Promise<void>>();

  constructor(list: List<T> = listFolder as unknown as List<T>) {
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
    this.#parts = new Map();
    void this.#load(0, this.#left.signal);
  }

  /** Makes sure that these entries come. */
  need(first: number, last: number): void {
    if (this.status !== "ready") return;
    for (let part = Math.floor(Math.max(0, first) / PART); part <= Math.floor(last / PART); part++) {
      const isLoaded = this.entries[part * PART] !== undefined;
      if (part * PART < this.entries.length && !isLoaded) void this.#load(part, this.#left.signal);
    }
  }

  close(): void {
    this.#left.abort();
  }

  /** The entries at these places. Loads those that aren't there yet. */
  async take(places: number[]): Promise<T[]> {
    const { signal } = this.#left;
    const missing = new Set(places.filter((place) => !this.entries[place]).map((place) => Math.floor(place / PART)));
    for (const part of missing) await this.#load(part, signal);
    const taken = places.map((place) => this.entries[place]).filter((entry) => entry !== undefined);
    if (signal.aborted || taken.length < places.length) throw new ApiError("changed", "The folder couldn't be loaded. Try again");
    return taken;
  }

  /** Only once for each part, also when it is asked for again before it is there. */
  #load(part: number, signal: AbortSignal): Promise<void> {
    if (signal.aborted) return Promise.resolve();
    const asked = this.#parts.get(part) ?? this.#ask(part, signal, this.#parts);
    this.#parts.set(part, asked);
    return asked;
  }

  async #ask(part: number, signal: AbortSignal, parts: Map<number, Promise<void>>): Promise<void> {
    const offset = part * PART;
    try {
      const { path, sort, descending } = this.#asked;
      const listing = await this.#list(path, { sort, descending, offset, limit: PART, signal });
      if (signal.aborted) return;
      if (part > 0 && listing.total !== this.entries.length) return this.refresh();
      const entries: (T | undefined)[] = part === 0 ? Array.from({ length: listing.total }) : [...this.entries];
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
