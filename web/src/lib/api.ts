import type { Choice, Found, Grant, Listing, Outcome, Person, Problem, Sort, Token, Transfer, TrashItem, User } from "./types";
import type { NewUpload } from "./upload";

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

/** What has `text` in its name, everywhere. */
export async function searchFiles(text: string): Promise<Found> {
  return (await (await request(`/api/search?${new URLSearchParams({ text })}`, {})).json()) as Found;
}

/** The folders on the desktop, in their order. */
export async function saveDesktop(folders: string[]): Promise<void> {
  await post("/api/desktop", { folders });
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

export async function listTokens(): Promise<Token[]> {
  return ((await (await request("/api/tokens", {})).json()) as { tokens: Token[] }).tokens;
}

/** Returns the token, which nobody gets to see again. */
export async function createToken(token: { name: string; folders: Grant[]; expires: number }): Promise<string> {
  return ((await (await post("/api/tokens", token)).json()) as { token: string }).token;
}

export async function removeToken(id: number): Promise<void> {
  await post(`/api/tokens/${id}/remove`, {});
}

export async function listUsers(): Promise<Person[]> {
  return people(await request("/api/users", {}));
}

/** Like the two that follow, it returns all users. */
export async function createUser(user: { username: string; password: string; role: User["role"]; folders: Grant[] }): Promise<Person[]> {
  return people(await post("/api/users", user));
}

/** With a `password`, their sessions and tokens end. */
export async function changeUser(id: number, change: { role: User["role"]; folders: Grant[]; password?: string }): Promise<Person[]> {
  return people(await post(`/api/users/${id}`, change));
}

export async function removeUser(id: number): Promise<Person[]> {
  return people(await post(`/api/users/${id}/remove`, {}));
}

export async function changePassword(current: string, password: string): Promise<void> {
  await post("/api/password", { current, password });
}

/** Where a browser gets the file at `path`, to show it. */
export function contentsUrl(path: string): string {
  return `/api/files?${new URLSearchParams({ path })}`;
}

/** The first `most` bytes, and whether there are more. */
export async function readStart(path: string, most: number, signal: AbortSignal): Promise<{ bytes: Uint8Array; isPart: boolean }> {
  const response = await request(contentsUrl(path), { headers: { Range: `bytes=0-${most - 1}` }, signal }).catch((error) => {
    // An empty file has no first byte.
    if (error instanceof ApiError && error.code === "bad_range") return undefined;
    throw error;
  });
  if (!response) return { bytes: new Uint8Array(), isPart: false };
  const bytes = new Uint8Array(await response.arrayBuffer());
  const size = Number(response.headers.get("Content-Range")?.split("/")[1] ?? bytes.length);
  return { bytes, isPart: size > bytes.length };
}

/** Where a browser downloads these. More than one file comes as a zip. */
export async function prepareDownload(paths: string[]): Promise<string> {
  const { id } = (await (await post("/api/downloads", { paths })).json()) as { id: string };
  return `/api/downloads/${id}`;
}

export async function createUpload(upload: NewUpload, signal: AbortSignal): Promise<string> {
  const response = await request("/api/uploads", { method: "POST", body: JSON.stringify(upload), signal });
  return ((await response.json()) as { id: string }).id;
}

export async function sendPart(id: string, offset: number, bytes: ArrayBuffer, signal: AbortSignal): Promise<void> {
  await request(`/api/uploads/${id}/parts?offset=${offset}`, { method: "POST", body: bytes, headers: { "Content-Type": "application/octet-stream" }, signal });
}

/** Gives the file its name, and returns its path. */
export async function finishUpload(id: string): Promise<string> {
  return changed(await post(`/api/uploads/${id}/finish`, {}));
}

export async function cancelUpload(id: string): Promise<void> {
  await post(`/api/uploads/${id}/cancel`, {});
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

async function people(response: Response): Promise<Person[]> {
  return ((await response.json()) as { users: Person[] }).users;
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
    response = await fetch(url, { ...options, headers: options.headers ?? (options.body ? { "Content-Type": "application/json" } : {}) });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError("offline", "The server doesn't answer");
  }
  if (response.ok) return response;
  const problem = (await response.json().catch(() => ({}))) as { code?: string; detail?: string };
  // Something in front of the server answered for it.
  if (!problem.code && response.status >= 502) throw new ApiError("offline", "The server doesn't answer");
  // The windows are saved, so they are there again after logging in.
  if (problem.code === "logged_out") location.assign("/login");
  throw new ApiError(problem.code ?? "failed", problem.detail ?? "The server can't do this now");
}
