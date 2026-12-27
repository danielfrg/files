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

export type Sort = "name" | "size" | "modified" | "kind";
