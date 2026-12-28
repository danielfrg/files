// Dragging files from one place to another, also between windows.
import { canGo, type Carried } from "../lib/carry";
import { failed } from "./notices";
import { transfers } from "./transfers.svelte";

const TYPE = "application/x-files-paths";
const isApple = /Mac|iP(hone|ad)/.test(navigator.platform);

let carried: { known: Carried; all: Promise<string[]> } | undefined;

/** `known` are the paths that are there already, and `all` the others too. */
export function startDrag(event: DragEvent, known: Carried, all: Promise<string[]>, label: string): void {
  if (!event.dataTransfer) return;
  // Said when it is dropped, and not when it isn't.
  all.catch(() => {});
  carried = { known, all };
  event.dataTransfer.setData(TYPE, "");
  event.dataTransfer.effectAllowed = "copyMove";
  const image = document.createElement("div");
  image.className = "drag-image";
  image.textContent = label;
  document.body.append(image);
  event.dataTransfer.setDragImage(image, -12, -8);
  setTimeout(() => image.remove());
}

/** Whether files from here are being dragged. */
export function isDragging(event: DragEvent): boolean {
  return carried !== undefined && !!event.dataTransfer?.types.includes(TYPE);
}

/** Whether what is dragged can be dropped in the folder `target`. Then the pointer shows what would happen. */
export function dragOver(event: DragEvent, target: string): boolean {
  if (!event.dataTransfer || !carried || !isDragging(event)) return false;
  const isCopy = isCopying(event);
  if (!canGo(carried.known, target, isCopy)) return false;
  event.preventDefault();
  event.dataTransfer.dropEffect = isCopy ? "copy" : "move";
  return true;
}

export async function drop(event: DragEvent, target: string): Promise<void> {
  if (!dragOver(event, target) || !carried) return;
  const isCopy = isCopying(event);
  const { all } = carried;
  carried = undefined;
  try {
    await transfers.start(isCopy ? "copy" : "move", await all, target);
  } catch (error) {
    failed(isCopy ? "Nothing copied" : "Nothing moved", error);
  }
}

function isCopying(event: DragEvent): boolean {
  return event.altKey || (!isApple && event.ctrlKey);
}
