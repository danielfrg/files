// What the lists of files show next to the name.
import { formatDate, formatSize, kindOf } from "../../lib/format";
import type { Entry, Sort } from "../../lib/types";

export type Column<T> = {
  id: string;
  label: string;
  /** What pressing its heading sorts by, if it does. */
  sort?: Sort;
  text: (entry: T) => string;
};

/** Something in the trash, as an entry. */
export type Trashed = Entry & { id: string; from: string };

const modified = (entry: Entry) => (entry.modified ? formatDate(entry.modified) : "");

export const fileColumns: Column<Entry>[] = [
  { id: "size", label: "Size", sort: "size", text: (entry) => (entry.kind === "file" ? formatSize(entry.size) : "") },
  { id: "modified", label: "Modified", sort: "modified", text: modified },
  { id: "kind", label: "Kind", sort: "kind", text: (entry) => kindOf(entry).label },
];

export const trashColumns: Column<Trashed>[] = [
  { id: "from", label: "From", text: (entry) => entry.from },
  { id: "modified", label: "Deleted", text: modified },
];
