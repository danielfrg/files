// What the server answers.

export type User = { username: string; role: "admin" | "member" };

/** What may be done in a folder and in all that is in it. A folder in it can have its own. */
export type Grant = { path: string; write: boolean };

/** An admin has all folders, whatever is in `folders`. */
export type Person = User & { id: number; folders: Grant[] };

/** The times are in milliseconds since 1970. */
export type Token = {
  id: number;
  name: string;
  username: string;
  folders: Grant[];
  created: number;
  /** 0 when it never ends. */
  expires: number;
  /** 0 when it wasn't used yet. */
  used: number;
};

export type Entry = {
  name: string;
  /** `folder` and `file` also for links to them. `link` leads nowhere, and `other` is something like a socket. */
  kind: "folder" | "file" | "link" | "other";
  size: number;
  /** Milliseconds since 1970. */
  modified: number;
  openable: boolean;
};

export type Listing = {
  path: string;
  /** The part that was asked for. */
  entries: Entry[];
  /** How many there are in the folder. */
  total: number;
};

export type Match = Pick<Entry, "kind" | "size" | "modified"> & { path: string };

/** `complete` is false when there can be more. */
export type Found = { matches: Match[]; complete: boolean };

export type TrashItem = {
  id: string;
  name: string;
  /** Where it was. */
  path: string;
  kind: "folder" | "file" | "link" | "other";
  size: number;
  /** Milliseconds since 1970. */
  deleted: number;
  username: string;
};

/** What went well and what didn't, when something is done with many. */
export type Outcome = {
  done: { id: string; path: string }[];
  failed: { id: string; path: string; code: string; detail: string }[];
};

export type Sort = "name" | "size" | "modified" | "kind";

/** Something that goes on in the background. */
export type Transfer = {
  id: number;
  /** `erase` empties the trash. An `upload` is done by this tab, and the server doesn't know of it. */
  kind: "copy" | "move" | "erase" | "upload";
  /** `asking` waits for an answer about names that are taken. */
  status: "waiting" | "running" | "stopping" | "asking" | "done" | "failed" | "cancelled";
  username: string;
  /** The name of the token it was started with, or nothing. */
  token: string;
  /** The folder where it goes. */
  target: string;
  /** The first of the things. */
  name: string;
  count: number;
  /** The folder where the first one was. */
  origin: string;
  /** 1 when it is known how much there is to do. */
  planned: number;
  total_files: number;
  done_files: number;
  /** 0 when nothing has to be copied. */
  total_bytes: number;
  done_bytes: number;
  failed: number;
  skipped: number;
  conflicts: number;
  current: string;
  created: number;
  /** 0 until then. */
  finished: number;
};

/** A file that needs an answer, or that went wrong. Then it has a `code` and a `detail`. */
export type Problem = {
  item: number;
  source: string;
  target: string;
  size: number;
  modified: number;
  there_size: number;
  there_modified: number;
  code: string;
  detail: string;
};

export type Choice = "skip" | "keep_both" | "replace";
