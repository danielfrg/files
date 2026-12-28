// Dragging files from one place to another, also between windows and from the computer.
import { canGo, type Carried } from "../lib/carry";
import { gather, isFromComputer } from "./dropped";
import { failed } from "./notices";
import { transfers } from "./transfers.svelte";
import { uploads } from "./uploads.svelte";

const TYPE = "application/x-files-";
const isApple = /Mac|iP(hone|ad)/.test(navigator.platform);

/** `type` is different each time, so that a drag from another tab isn't taken for the last one from here. */
let carried: { type: string; known: Carried; all: Promise<string[]> } | undefined;

// Also when it was dropped nowhere.
addEventListener("dragend", () => (carried = undefined));

/** `known` are the paths that are there already, and `all` the others too. */
export function startDrag(event: DragEvent, known: Carried, all: Promise<string[]>, label: string): void {
  if (!event.dataTransfer) return;
  // Said when it is dropped, and not when it isn't.
  all.catch(() => {});
  carried = { type: TYPE + crypto.getRandomValues(new Uint32Array(2)).join("-"), known, all };
  event.dataTransfer.setData(carried.type, "");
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
  return carried !== undefined && !!event.dataTransfer?.types.includes(carried.type);
}

/** Whether what is dragged can be dropped in the folder `target`. Then the pointer shows what would happen. */
export function dragOver(event: DragEvent, target: string): boolean {
  if (event.dataTransfer && isFromComputer(event)) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    return true;
  }
  if (!event.dataTransfer || !carried || !isDragging(event)) return false;
  const isCopy = isCopying(event);
  if (!canGo(carried.known, target, isCopy)) return false;
  event.preventDefault();
  event.dataTransfer.dropEffect = isCopy ? "copy" : "move";
  return true;
}

export async function drop(event: DragEvent, target: string): Promise<void> {
  if (!dragOver(event, target)) return;
  if (event.dataTransfer && isFromComputer(event)) {
    try {
      uploads.start(await gather(event.dataTransfer), target);
    } catch (error) {
      failed("Nothing uploaded", error);
    }
    return;
  }
  if (!carried) return;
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
