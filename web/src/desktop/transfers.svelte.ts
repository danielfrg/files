import { toast } from "@ui-sdk/svelte/toast";
import { tick } from "svelte";
import { listTransfers, startTransfer } from "../lib/api";
import { announce } from "../lib/changes";
import { changesOf, detailOf, isActive, type Sample, secondsLeft, titleOf } from "../lib/transfers";
import type { Transfer } from "../lib/types";

const FIRST_MS = 150;
const RUNNING_MS = 1000;
/** Somebody else can answer, or start one. */
const IDLE_MS = 5000;
/** Open folders aren't asked for more often while something goes on. */
const ANNOUNCE_MS = 2500;
/** The speed goes by this many of the last answers. */
const SAMPLES = 15;

/** What the server does in the background. It is asked every second while something runs. */
class Transfers {
  all = $state.raw<Transfer[]>([]);
  status = $state<"loading" | "ready" | "failed">("loading");
  /** The one that people are asked about now. */
  asking = $state<number>();
  active = $derived(this.all.filter(isActive));
  /** Whether the list is open, under its button in the top bar. */
  isShown = $state(false);

  /** Started here, and not asked about yet. */
  #mine = new Set<number>();
  #samples = new Map<number, Sample[]>();
  /** What the windows know of. */
  #announced: Transfer[] | undefined;
  #announcedAt = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #delay = FIRST_MS;
  #watchers = 0;
  #turn = 0;

  async start(kind: "copy" | "move", paths: string[], target: string): Promise<void> {
    this.follow(await startTransfer(kind, paths, target));
  }

  /** Shows one that was just started here. */
  follow(transfer: Transfer): void {
    this.#mine.add(transfer.id);
    this.all = [...this.all.filter(({ id }) => id !== transfer.id), transfer];
    this.look();
  }

  /** Asks the server soon, and goes on while something is active. */
  look(): void {
    this.#delay = FIRST_MS;
    this.#wait(0);
  }

  /** Also asks while nothing is active, until the function it returns is called. */
  watch(): () => void {
    this.#watchers++;
    this.look();
    return () => void this.#watchers--;
  }

  secondsLeft(transfer: Transfer): number | undefined {
    return secondsLeft(transfer, this.#samples.get(transfer.id) ?? []);
  }

  /** The notice stays until the list has the focus, or it would give it back to what had it before. */
  async #showNow(): Promise<void> {
    this.isShown = true;
    await tick();
  }

  #wait(delay: number): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.#ask(), delay);
  }

  async #ask(): Promise<void> {
    const turn = ++this.#turn;
    try {
      const all = await listTransfers();
      // Asked again in the meantime.
      if (turn !== this.#turn) return;
      this.#take(all);
      this.status = "ready";
    } catch {
      if (turn !== this.#turn) return;
      if (this.status === "loading") this.status = "failed";
      if (this.active.length > 0 || this.#watchers > 0) this.#wait(IDLE_MS);
      return;
    }
    const isRunning = this.active.some(({ status }) => status !== "asking");
    if (isRunning) {
      this.#wait(this.#delay);
      this.#delay = Math.min(RUNNING_MS, this.#delay * 2);
    } else if (this.active.length > 0 || this.#watchers > 0) this.#wait(IDLE_MS);
  }

  #take(all: Transfer[]): void {
    const now = Date.now();
    const samples = new Map<number, Sample[]>();
    for (const { id, status, done_bytes: bytes } of all) {
      if (status === "running") samples.set(id, [...(this.#samples.get(id) ?? []), { at: now, bytes }].slice(-SAMPLES));
    }
    this.#samples = samples;
    const before = new Map(this.all.map((transfer) => [transfer.id, transfer]));
    this.all = all;

    for (const transfer of all) {
      const old = before.get(transfer.id);
      if (transfer.status === "failed" && old && isActive(old)) {
        toast.error(titleOf(transfer), { description: detailOf(transfer), action: { label: "Show", onAction: () => this.#showNow() } });
      }
      if (transfer.status === "asking" && this.asking === undefined && this.#mine.delete(transfer.id)) this.asking = transfer.id;
    }
    this.#announce(all, now);
  }

  #announce(all: Transfer[], now: number): void {
    const known = this.#announced;
    if (!known) {
      this.#announced = all.filter((transfer) => !this.#mine.has(transfer.id));
      if (this.#announced.length === all.length) return;
    }
    const isDue = now - this.#announcedAt >= ANNOUNCE_MS;
    const old = this.#announced ?? [];
    // Those that go on have to wait. Those that ended don't.
    const next = all.flatMap((transfer) => (isDue || !isActive(transfer) ? [transfer] : old.filter(({ id }) => id === transfer.id)));
    const changes = changesOf(old, next);
    this.#announced = next;
    if (changes.length === 0) return;
    this.#announcedAt = now;
    // One for all of them: a folder is loaded again once.
    announce({
      folders: [...new Set(changes.flatMap(({ folders }) => folders))],
      paths: [...new Set(changes.flatMap(({ paths }) => paths ?? []))],
      trash: changes.some(({ trash }) => trash),
    });
  }
}

export const transfers = new Transfers();
