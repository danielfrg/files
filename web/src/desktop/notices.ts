// Short messages about what was just done.
import { toast } from "@ui-sdk/svelte/toast";
import { restore } from "../lib/api";
import { announce } from "../lib/changes";
import { parent } from "../apps/files/history";
import type { Outcome } from "../lib/types";

/** `film.mkv`, or how many. */
function what(names: string[]): string {
  return names.length === 1 ? (names[0] ?? "") : `${names.length.toLocaleString("en")} items`;
}

function nameOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** Why these failed, each reason once. */
export function reasons(failed: Outcome["failed"]): string {
  return [...new Set(failed.map((one) => one.detail))].join(". ");
}

/** Says what is in the trash now, and what isn't. */
export function trashed({ done, failed }: Outcome): void {
  if (done.length > 0) {
    toast(`${what(done.map((one) => nameOf(one.path)))} moved to the trash`, {
      action: { label: "Undo", onAction: () => void putBack(done.map((one) => one.id)) },
    });
  }
  if (failed.length > 0) toast.error(`${what(failed.map((one) => nameOf(one.path)))} not moved to the trash`, { description: reasons(failed) });
}

/** Takes these out of the trash. `names` are for those that stay in it. */
export async function putBack(ids: string[], names = new Map<string, string>()): Promise<void> {
  const { done, failed } = await restore(ids);
  const paths = done.map((one) => one.path);
  announce({ folders: [...new Set(paths.map(parent))], paths, trash: true });
  if (failed.length > 0) toast.error(`${what(failed.map((one) => names.get(one.id) ?? "1 item"))} not restored`, { description: reasons(failed) });
}

export function failed(title: string, error: unknown): void {
  toast.error(title, { description: error instanceof Error ? error.message : String(error) });
}
