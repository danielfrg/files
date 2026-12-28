import { join, parent } from "../apps/files/history";
import { ApiError, cancelUpload, createFolder, createUpload, finishUpload, sendPart } from "../lib/api";
import { announce } from "../lib/changes";
import { isActive, type Sample, sampled, secondsLeft } from "../lib/transfers";
import type { Choice, Problem, Transfer } from "../lib/types";
import { DELAYS, type NewUpload, sendFile, type Server } from "../lib/upload";

/** `folder` is where it was in what was dropped, like `trip/day 1`. */
export type Item = { file: File; name: string; folder: string };
/** A folder comes before those that are in it. */
export type Dropped = { files: Item[]; folders: string[] };

type Waiting = Item & { choice: NewUpload["choice"] };

/** What was dropped or chosen at once. */
type Batch = {
  id: number;
  target: string;
  name: string;
  count: number;
  files: Item[];
  folders: string[];
  queue: Waiting[];
  /** Their names are taken. */
  taken: Item[];
  problems: { item?: Item; folder?: string; error: ApiError }[];
  /** For all names that are taken from now on. */
  choice?: Choice;
  /** Bytes of the files that are on their way. */
  sending: Map<Item, number>;
  doneBytes: number;
  doneFiles: number;
  skipped: number;
  isRunning: boolean;
  stop: AbortController;
  samples: Sample[];
  created: number;
  finished: number;
  /** What the windows don't know of yet. */
  changed: Set<string>;
};

const AT_ONCE = 3;
/** Open folders aren't asked for more often. */
const ANNOUNCE_MS = 2500;

const server = { create: createUpload, send: sendPart, finish: finishUpload, cancel: cancelUpload, createFolder };

/** What this tab sends to the server. It ends when the tab is closed. */
export class Uploads {
  /** In the same form as what the server does. The ids are below 0. */
  all = $state.raw<Transfer[]>([]);
  active = $derived(this.all.filter(isActive));
  /** The one that people are asked about now. */
  asking = $state<number>();
  #batches = new Map<number, Batch>();
  #next = -1;
  #announcedAt = 0;

  /** The next name that is taken. */
  question = $derived.by(() => {
    void this.all;
    const batch = this.#batches.get(this.asking ?? 0);
    const item = batch?.taken[0];
    return batch && item ? { name: item.name, folder: join(batch.target, item.folder).replace(/(.)\/$/, "$1"), others: batch.taken.length - 1 } : undefined;
  });

  constructor(
    private readonly api: Server & { createFolder: (path: string) => Promise<string> } = server,
    private readonly delays = DELAYS,
  ) {}

  start({ files, folders }: Dropped, target: string): void {
    if (files.length + folders.length === 0) return;
    const tops = new Set([...folders, ...files.map((item) => (item.folder ? `${item.folder}/` : item.name))].map((path) => path.split("/")[0] ?? ""));
    const id = this.#next--;
    const batch: Batch = {
      id,
      target,
      name: [...tops][0] ?? "",
      count: tops.size === 1 ? Math.max(1, files.length) : Math.max(tops.size, files.length),
      files,
      folders,
      queue: files.map((item) => ({ ...item, choice: "fail" })),
      taken: [],
      problems: [],
      sending: new Map(),
      doneBytes: 0,
      doneFiles: 0,
      skipped: 0,
      isRunning: false,
      stop: new AbortController(),
      samples: [],
      created: Date.now(),
      finished: 0,
      changed: new Set(),
    };
    this.#batches.set(id, batch);
    void this.#run(batch);
  }

  /** For the file in `question`, or for all in its upload. */
  answer(choice: Choice, isForAll: boolean): void {
    const batch = this.#batches.get(this.asking ?? 0);
    if (!batch) return;
    if (isForAll) batch.choice = choice;
    for (const item of batch.taken.splice(0, isForAll ? batch.taken.length : 1)) this.#decide(batch, item, choice);
    if (batch.taken.length === 0) this.asking = undefined;
    this.#show(batch);
    void this.#run(batch);
  }

  cancel(id: number): void {
    const batch = this.#batches.get(id);
    if (!batch) return;
    batch.stop.abort();
    batch.finished = Date.now();
    if (this.asking === id) this.asking = undefined;
    this.#show(batch);
    this.#announce(batch, true);
  }

  retry(id: number): void {
    const batch = this.#batches.get(id);
    if (!batch) return;
    const problems = batch.problems;
    batch.problems = [];
    batch.finished = 0;
    batch.folders = problems.flatMap(({ folder }) => folder ?? []);
    batch.queue.push(...problems.flatMap(({ item }) => (item ? [{ ...item, choice: "fail" as const }] : [])));
    void this.#run(batch);
  }

  /** Forgets those that ended. */
  clear(): void {
    for (const { id } of this.all.filter((one) => !isActive(one))) this.#batches.delete(id);
    this.all = this.all.filter(isActive);
  }

  problems(id: number): Problem[] {
    const batch = this.#batches.get(id);
    return (batch?.problems ?? []).map(({ item, folder, error }, index) => ({
      item: index,
      source: item?.name ?? folder ?? "",
      target: this.#pathOf(batch as Batch, item, folder),
      size: item?.file.size ?? 0,
      modified: item?.file.lastModified ?? 0,
      there_size: 0,
      there_modified: 0,
      code: error.code,
      detail: error.message,
    }));
  }

  secondsLeft(transfer: Transfer): number | undefined {
    return secondsLeft(transfer, this.#batches.get(transfer.id)?.samples ?? []);
  }

  async #run(batch: Batch): Promise<void> {
    if (batch.isRunning || batch.stop.signal.aborted) return;
    batch.isRunning = true;
    this.#show(batch);
    for (const folder of batch.folders.splice(0)) {
      if (!batch.stop.signal.aborted) await this.#makeFolder(batch, folder);
    }
    // An answer can add to the queue when the others have stopped.
    while (batch.queue.length > 0) await Promise.all(Array.from({ length: AT_ONCE }, () => this.#work(batch)));
    batch.isRunning = false;
    if (batch.stop.signal.aborted) return;
    if (batch.taken.length === 0) batch.finished = Date.now();
    this.#show(batch);
    this.#announce(batch, true);
  }

  async #makeFolder(batch: Batch, folder: string): Promise<void> {
    const path = this.#pathOf(batch, undefined, folder);
    try {
      await this.api.createFolder(path);
      batch.changed.add(parent(path));
    } catch (error) {
      // What is in it goes to the folder that is there.
      const problem = asError(error);
      if (problem.code !== "exists") batch.problems.push({ folder, error: problem });
    }
  }

  async #work(batch: Batch): Promise<void> {
    for (let item = batch.queue.shift(); item; item = batch.queue.shift()) await this.#send(batch, item);
  }

  async #send(batch: Batch, item: Waiting): Promise<void> {
    const { signal } = batch.stop;
    if (signal.aborted) return;
    const folder = item.folder ? join(batch.target, item.folder) : batch.target;
    const onsent = (bytes: number) => {
      batch.sending.set(item, bytes);
      this.#show(batch);
    };
    try {
      await sendFile(this.api, item.file, { folder, name: item.name, choice: item.choice }, { signal, onsent, delays: this.delays });
      batch.doneFiles++;
      batch.doneBytes += item.file.size;
      batch.changed.add(folder);
    } catch (error) {
      if (signal.aborted) return;
      const problem = asError(error);
      if (problem.code === "exists" && item.choice === "fail") this.#ask(batch, item);
      else batch.problems.push({ item, error: problem });
      // Nobody has to wait for the others to find out the same.
      if (problem.code === "offline") batch.problems.push(...batch.queue.splice(0).map((other) => ({ item: other, error: problem })));
    } finally {
      batch.sending.delete(item);
    }
    this.#show(batch);
    this.#announce(batch, false);
  }

  #ask(batch: Batch, item: Item): void {
    if (batch.choice) return this.#decide(batch, item, batch.choice);
    batch.taken.push(item);
    if (batch.taken.length === 1) this.asking ??= batch.id;
  }

  #decide(batch: Batch, item: Item, choice: Choice): void {
    if (choice !== "skip") return void batch.queue.push({ ...item, choice });
    batch.skipped++;
    batch.doneBytes += item.file.size;
  }

  #pathOf(batch: Batch, item?: Item, folder = item?.folder ?? ""): string {
    const place = folder ? join(batch.target, folder) : batch.target;
    return item ? join(place, item.name) : place;
  }

  #statusOf(batch: Batch): Transfer["status"] {
    if (batch.stop.signal.aborted) return "cancelled";
    if (batch.isRunning || batch.queue.length > 0) return "running";
    if (batch.taken.length > 0) return "asking";
    return batch.problems.length > 0 ? "failed" : "done";
  }

  #show(batch: Batch): void {
    if (!this.#batches.has(batch.id)) return;
    const bytes = batch.doneBytes + [...batch.sending.values()].reduce((sum, sent) => sum + sent, 0);
    batch.samples = sampled(batch.samples, { at: Date.now(), bytes });
    const shown: Transfer = {
      id: batch.id,
      kind: "upload",
      status: this.#statusOf(batch),
      username: "",
      token: "",
      target: batch.target,
      name: batch.name,
      count: batch.count,
      origin: "",
      planned: 1,
      total_files: batch.files.length,
      done_files: batch.doneFiles,
      total_bytes: batch.files.reduce((sum, { file }) => sum + file.size, 0),
      done_bytes: bytes,
      failed: batch.problems.length,
      skipped: batch.skipped,
      conflicts: batch.taken.length,
      current: "",
      created: batch.created,
      finished: batch.finished,
    };
    this.all = this.all.some(({ id }) => id === batch.id) ? this.all.map((one) => (one.id === batch.id ? shown : one)) : [...this.all, shown];
  }

  #announce(batch: Batch, isLast: boolean): void {
    if (batch.changed.size === 0 || (!isLast && Date.now() - this.#announcedAt < ANNOUNCE_MS)) return;
    this.#announcedAt = Date.now();
    const folders = [...batch.changed];
    batch.changed.clear();
    // What was replaced is in the trash.
    announce({ folders, trash: isLast });
  }
}

function asError(error: unknown): ApiError {
  return error instanceof ApiError ? error : new ApiError("failed", error instanceof Error ? error.message : String(error));
}

export const uploads = new Uploads();
