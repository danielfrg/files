// Files and folders from the computer.
import type { Dropped, Item } from "./uploads.svelte";

/** Macs put it in every folder, and it is nobody's file. */
const IGNORED = ".DS_Store";

/** Macs can write é as two characters, and then the name wouldn't be the same as elsewhere. */
const plain = (name: string) => name.normalize("NFC");

/** Whether what is dragged comes from outside the browser. */
export function isFromComputer(event: DragEvent): boolean {
  return !!event.dataTransfer?.types.includes("Files");
}

export function chosen(files: Iterable<File>): Dropped {
  return { files: [...files].map((file) => ({ file, name: plain(file.name), folder: "" })), folders: [] };
}

/** All that was dropped, with what is in the folders. The browser only gives it while the event goes on. */
export function gather(data: DataTransfer): Promise<Dropped> {
  const entries = [...data.items].flatMap((item) => (item.kind === "file" ? (item.webkitGetAsEntry() ?? []) : []));
  return collect(entries);
}

export async function collect(entries: FileSystemEntry[]): Promise<Dropped> {
  const files: Item[] = [];
  const folders: string[] = [];
  const add = async (entry: FileSystemEntry, folder: string): Promise<void> => {
    const name = plain(entry.name);
    if (name === IGNORED) return;
    if (entry.isFile) {
      const file = await new Promise<File>((done, fail) => (entry as FileSystemFileEntry).file(done, fail));
      files.push({ file, name, folder });
      return;
    }
    const path = folder ? `${folder}/${name}` : name;
    folders.push(path);
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    // It gives them in parts, and nothing at the end.
    for (;;) {
      const part = await new Promise<FileSystemEntry[]>((done, fail) => reader.readEntries(done, fail));
      if (part.length === 0) break;
      for (const one of part) await add(one, path);
    }
  };
  for (const entry of entries) await add(entry, "");
  return { files, folders };
}
