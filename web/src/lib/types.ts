// What the server answers.

export type User = { username: string; role: "admin" | "member" };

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
