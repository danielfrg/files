import type { Listing, Sort } from "./types";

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
