// The keys for what can be done with files, as the menu shows them.
const isApple = /Mac|iP(hone|ad)/.test(navigator.platform);

const hasKeys = !matchMedia("(pointer: coarse)").matches;

export const RENAME_KEY = hasKeys ? "F2" : undefined;
export const TRASH_KEY = hasKeys ? (isApple ? "mod+backspace" : "delete") : undefined;

export function isTrashKey(event: KeyboardEvent): boolean {
  return event.key === "Delete" || (event.key === "Backspace" && event.metaKey);
}

export const CUT_KEY = hasKeys ? "mod+x" : undefined;
export const COPY_KEY = hasKeys ? "mod+c" : undefined;
export const PASTE_KEY = hasKeys ? "mod+v" : undefined;

/** `c`, `x` or `v`, with the key for commands. */
export function clipboardKey(event: KeyboardEvent): string | undefined {
  const isCommand = (isApple ? event.metaKey : event.ctrlKey) && !event.altKey && !event.shiftKey;
  const key = event.key.toLowerCase();
  return isCommand && ["c", "x", "v"].includes(key) ? key : undefined;
}

/** Whether a menu was opened with the pointer, and not with the keyboard. */
export function isFromPointer(event: Event | undefined): boolean {
  if (!(event instanceof PointerEvent)) return false;
  return event.type !== "contextmenu" || event.button === 2 || event.ctrlKey || event.pointerType === "touch" || event.pointerType === "pen";
}
