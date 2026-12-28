import { isIn } from "../apps/files/history";

/** Things that are being dragged, or that were cut or copied. All of them are in `folder`. */
export type Carried = { folder: string; paths: string[] };

/** Whether they can go to the folder `target`: not where they are already, and no folder into itself. */
export function canGo({ folder, paths }: Carried, target: string, isCopy: boolean): boolean {
  if (target === folder) return isCopy;
  return !paths.some((path) => isIn(target, path));
}
