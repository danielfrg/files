// Sends one file to the server. No DOM in here.
import { ApiError } from "./api";

/** The most the server takes at once. */
export const PART = 4 * 1024 * 1024;

/** How long to wait before each time the server is asked again. Together long enough for a restart. */
export const DELAYS = [1000, 2000, 4000, 8000, 15000, 15000, 15000];

export type NewUpload = { folder: string; name: string; size: number; modified: number; choice: "fail" | "keep_both" | "replace" };

export type Server = {
  create: (upload: NewUpload, signal: AbortSignal) => Promise<string>;
  send: (id: string, offset: number, bytes: ArrayBuffer, signal: AbortSignal) => Promise<void>;
  /** Gives the file its name, and returns its path. */
  finish: (id: string) => Promise<string>;
  cancel: (id: string) => Promise<void>;
};

type Options = { signal: AbortSignal; onsent: (bytes: number) => void; delays: number[] };

/** Returns the path, when the server could still say it. */
export async function sendFile(server: Server, file: File, to: Pick<NewUpload, "folder" | "name" | "choice">, options: Options): Promise<string | undefined> {
  const { signal, onsent, delays } = options;
  const id = await steadily(() => server.create({ ...to, size: file.size, modified: file.lastModified }, signal), signal, delays);
  try {
    for (let at = 0; at < file.size; at += PART) {
      const bytes = await read(file.slice(at, at + PART));
      await steadily(() => server.send(id, at, bytes, signal), signal, delays);
      onsent(at + bytes.byteLength);
      signal.throwIfAborted();
    }
    let isLost = false;
    return await steadily(
      () =>
        server.finish(id).catch((error) => {
          // It was finished before, and only the answer didn't come.
          if (isLost && error instanceof ApiError && error.code === "not_found") return undefined;
          isLost = true;
          throw error;
        }),
      signal,
      delays,
    );
  } catch (error) {
    // The server also forgets it by itself after a while.
    void server.cancel(id).catch(() => {});
    throw error;
  }
}

function read(part: Blob): Promise<ArrayBuffer> {
  return part.arrayBuffer().catch(() => {
    throw new ApiError("unreadable", "The file can't be read any more");
  });
}

/** Does `action` again while the server doesn't answer. */
async function steadily<T>(action: () => Promise<T>, signal: AbortSignal, delays: number[]): Promise<T> {
  for (const delay of delays) {
    signal.throwIfAborted();
    try {
      return await action();
    } catch (error) {
      if (signal.aborted || !(error instanceof ApiError) || error.code !== "offline") throw error;
    }
    await new Promise<void>((done) => {
      const timer = setTimeout(done, delay);
      signal.addEventListener("abort", () => (clearTimeout(timer), done()), { once: true });
    });
  }
  signal.throwIfAborted();
  return action();
}
