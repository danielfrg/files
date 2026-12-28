import type { Choice, Listing, Outcome, Problem, Sort, Transfer, TrashItem } from "./types";

/** Something the server refused, or `offline` when it didn't answer. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function logIn(username: string, password: string): Promise<void> {
  await request("/login", { method: "POST", body: JSON.stringify({ username, password }) });
}

export async function logOut(): Promise<void> {
  await request("/logout", { method: "POST" });
}

export type ListOptions = { sort?: Sort; descending?: boolean; offset?: number; limit?: number; signal?: AbortSignal };

export async function listFolder(path: string, options: ListOptions = {}): Promise<Listing> {
  const query = new URLSearchParams({
    path,
    sort: options.sort ?? "name",
    order: options.descending ? "desc" : "asc",
    offset: String(options.offset ?? 0),
    limit: String(options.limit ?? 500),
  });
  const response = await request(`/api/folders?${query}`, { signal: options.signal });
  return (await response.json()) as Listing;
}

/** Makes the folder, and returns its path. */
export async function createFolder(path: string): Promise<string> {
  return changed(await post("/api/folders", { path }));
}

/** Calls what is at `path` `name`, and returns its new path. */
export async function rename(path: string, name: string): Promise<string> {
  return changed(await post("/api/rename", { path, name }));
}

/** The server takes this many at once. */
const MOST = 100;

export function moveToTrash(paths: string[]): Promise<Outcome> {
  return inParts(
    paths,
    (part) => post("/api/trash", { paths: part }),
    (path) => ({ id: "", path }),
  );
}

export function restore(ids: string[]): Promise<Outcome> {
  return inParts(
    ids,
    (part) => post("/api/trash/restore", { ids: part }),
    (id) => ({ id, path: "" }),
  );
}

export async function listTrash(options: Pick<ListOptions, "offset" | "limit" | "signal"> = {}): Promise<{ items: TrashItem[]; total: number }> {
  const query = new URLSearchParams({ offset: String(options.offset ?? 0), limit: String(options.limit ?? 500) });
  const response = await request(`/api/trash?${query}`, { signal: options.signal });
  return (await response.json()) as { items: TrashItem[]; total: number };
}

export type Detail = { transfer: Transfer; problems: Problem[] };

export async function listTransfers(): Promise<Transfer[]> {
  return ((await (await request("/api/transfers", {})).json()) as { transfers: Transfer[] }).transfers;
}

export async function getTransfer(id: number): Promise<Detail> {
  return (await (await request(`/api/transfers/${id}`, {})).json()) as Detail;
}

/** Copies or moves `paths` into the folder `target`, and asks when names are taken. */
export async function startTransfer(kind: "copy" | "move", paths: string[], target: string): Promise<Transfer> {
  return (await (await post("/api/transfers", { kind, paths, target, choice: "ask" })).json()) as Transfer;
}

/** Deletes for good what was in the trash at `until`, in milliseconds since 1970. */
export async function emptyTrash(until: number): Promise<Transfer> {
  return (await (await post("/api/trash/empty", { until })).json()) as Transfer;
}

/** For the file `item`, or for all that wait for an answer. */
export async function answerTransfer(id: number, choice: Choice, item?: number): Promise<Detail> {
  return (await (await post(`/api/transfers/${id}/answer`, { choice, item: item ?? null })).json()) as Detail;
}

export async function cancelTransfer(id: number): Promise<void> {
  await post(`/api/transfers/${id}/cancel`, {});
}

export async function retryTransfer(id: number): Promise<void> {
  await post(`/api/transfers/${id}/retry`, { choice: "ask" });
}

/** Forgets those that ended. */
export async function clearTransfers(): Promise<void> {
  await post("/api/transfers/clear", {});
}

/** One part after the other. When the server doesn't take one, that and the rest failed. */
async function inParts(
  all: string[],
  send: (part: string[]) => Promise<Response>,
  name: (one: string) => { id: string; path: string },
): Promise<Outcome> {
  const outcome: Outcome = { done: [], failed: [] };
  for (let at = 0; at < all.length; at += MOST) {
    try {
      const part = (await (await send(all.slice(at, at + MOST))).json()) as Outcome;
      outcome.done.push(...part.done);
      outcome.failed.push(...part.failed);
    } catch (error) {
      const { code, message } = error instanceof ApiError ? error : new ApiError("failed", String(error));
      outcome.failed.push(...all.slice(at).map((one) => ({ ...name(one), code, detail: message })));
      break;
    }
  }
  return outcome;
}

async function changed(response: Response): Promise<string> {
  return ((await response.json()) as { path: string }).path;
}

function post(url: string, body: unknown): Promise<Response> {
  return request(url, { method: "POST", body: JSON.stringify(body) });
}

async function request(url: string, options: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { ...options, headers: options.body ? { "Content-Type": "application/json" } : {} });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError("offline", "The server doesn't answer");
  }
  if (response.ok) return response;
  const problem = (await response.json().catch(() => ({}))) as { code?: string; detail?: string };
  // The windows are saved, so they are there again after logging in.
  if (problem.code === "logged_out") location.assign("/login");
  throw new ApiError(problem.code ?? "failed", problem.detail ?? "The server can't do this now");
}
