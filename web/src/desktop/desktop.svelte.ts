// The folders on the desktop, which are also at the side of the Files windows. The server keeps them for each user.
import { renamed } from "../apps/files/history";
import { listFolder, saveDesktop } from "../lib/api";
import { listen } from "../lib/changes";
import { failed } from "./notices";
import { firstFolders } from "./places";

class Desktop {
  folders = $state.raw<string[]>([]);
  /** What the server has. */
  #saved: string[] = [];
  #saving: Promise<void> = Promise.resolve();

  /** `chosen` comes with the page. Null when nobody chose yet. */
  async start(chosen: string[] | null): Promise<void> {
    this.folders = this.#saved = chosen ?? [];
    if (chosen) return;
    // When it doesn't work, there just are none. The Files window says what is wrong.
    const first = await listFolder("/").then(({ entries }) => firstFolders(entries), () => []);
    if (this.folders === this.#saved) this.folders = this.#saved = first;
  }

  has(path: string): boolean {
    return this.folders.includes(path);
  }

  add(path: string): void {
    if (!this.has(path)) this.set([...this.folders, path]);
  }

  remove(path: string): void {
    this.set(this.folders.filter((folder) => folder !== path));
  }

  /** Shows them at once, and saves them after what is being saved. */
  set(folders: string[]): void {
    this.folders = folders;
    this.#saving = this.#saving.then(async () => {
      try {
        await saveDesktop(folders);
        this.#saved = folders;
      } catch (error) {
        if (this.folders === folders) this.folders = this.#saved;
        failed("The desktop wasn't saved", error);
      }
    });
  }
}

export const desktop = new Desktop();

listen(({ moved }) => {
  if (!moved) return;
  const now = desktop.folders.map((folder) => renamed(folder, moved.from, moved.to));
  if (now.some((folder, i) => folder !== desktop.folders[i])) desktop.set(now);
});
