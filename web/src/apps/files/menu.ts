// The keys for what can be done with files, as the menu shows them.
const isApple = /Mac|iP(hone|ad)/.test(navigator.platform);

export const TRASH_KEY = isApple ? "mod+backspace" : "delete";

export function isTrashKey(event: KeyboardEvent): boolean {
  return event.key === "Delete" || (event.key === "Backspace" && event.metaKey);
}

/** Whether a menu was opened with the pointer, and not with the keyboard. */
export function isFromPointer(event: Event | undefined): boolean {
  if (!(event instanceof PointerEvent)) return false;
  return event.type !== "contextmenu" || event.button === 2 || event.ctrlKey || event.pointerType === "touch" || event.pointerType === "pen";
}
