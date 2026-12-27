// The windows of the desktop: which there are, where, and which is on top. No DOM in here.

export type Box = { x: number; y: number; width: number; height: number };
/** What there is for windows, without the top bar. */
export type Screen = { width: number; height: number };
export type Side = "left" | "right";
export type Edge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export type AppWindow = {
  id: string;
  app: string;
  title: string;
  /** Where it is when it isn't maximized or on a side. */
  box: Box;
  state: "normal" | "maximized" | Side;
  minimized: boolean;
  /** The higher, the closer to the top. */
  order: number;
  /** What the app wants to remember, like the folder that is open. */
  data: unknown;
};

export const MIN_WIDTH = 360;
export const MIN_HEIGHT = 240;
/** How much of the title bar has to stay on the screen. */
const REACHABLE_WIDTH = 120;
const REACHABLE_HEIGHT = 40;
const STEP = 32;

type NewWindow = { id: string; name: string; size: { width: number; height: number } };

/** The one people work in. */
export function topWindow(windows: AppWindow[]): AppWindow | undefined {
  return windows
    .filter((window) => !window.minimized)
    .reduce<AppWindow | undefined>((top, window) => (top && top.order > window.order ? top : window), undefined);
}

export function open(windows: AppWindow[], app: NewWindow, data: unknown, screen: Screen): AppWindow[] {
  const width = Math.min(app.size.width, screen.width);
  const height = Math.min(app.size.height, screen.height);
  const last = topWindow(windows);
  const x = last ? last.box.x + STEP : Math.round((screen.width - width) / 2);
  const y = last ? last.box.y + STEP : Math.round((screen.height - height) / 2);
  const box = { x: wrap(x, screen.width - width), y: wrap(y, screen.height - height), width, height };
  const id = String(Math.max(0, ...windows.map((window) => Number(window.id))) + 1);
  return [
    ...windows,
    { id, app: app.id, title: app.name, box, state: "normal", minimized: false, order: nextOrder(windows), data },
  ];
}

export function close(windows: AppWindow[], id: string): AppWindow[] {
  return windows.filter((window) => window.id !== id);
}

export function focus(windows: AppWindow[], id: string): AppWindow[] {
  if (topWindow(windows)?.id === id) return windows;
  return change(windows, id, { minimized: false, order: nextOrder(windows) });
}

export function minimize(windows: AppWindow[], id: string): AppWindow[] {
  return change(windows, id, { minimized: true });
}

export function toggleMaximized(windows: AppWindow[], id: string): AppWindow[] {
  return windows.map((window) =>
    window.id === id ? { ...window, state: window.state === "maximized" ? "normal" : "maximized" } : window,
  );
}

export function snap(windows: AppWindow[], id: string, side: Side): AppWindow[] {
  return change(windows, id, { state: side });
}

export function move(windows: AppWindow[], id: string, x: number, y: number, screen: Screen): AppWindow[] {
  return windows.map((window) => {
    if (window.id !== id) return window;
    const { width, height } = shrink(window.box, screen);
    const box = {
      x: clamp(x, REACHABLE_WIDTH - width, screen.width - REACHABLE_WIDTH),
      y: clamp(y, 0, screen.height - REACHABLE_HEIGHT),
      width,
      height,
    };
    return { ...window, state: "normal", box };
  });
}

export function resize(windows: AppWindow[], id: string, box: Box): AppWindow[] {
  return change(windows, id, { state: "normal", box });
}

/** `box` with one of its edges or corners dragged. The other edges stay where they are. */
export function stretch(box: Box, edge: Edge, dx: number, dy: number): Box {
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  const next = { ...box };
  if (edge.includes("e")) next.width = Math.max(MIN_WIDTH, box.width + dx);
  if (edge.includes("s")) next.height = Math.max(MIN_HEIGHT, box.height + dy);
  if (edge.includes("w")) {
    next.x = Math.min(box.x + dx, right - MIN_WIDTH);
    next.width = right - next.x;
  }
  if (edge.includes("n")) {
    next.y = clamp(box.y + dy, 0, bottom - MIN_HEIGHT);
    next.height = bottom - next.y;
  }
  return next;
}

/** Where a window is drawn. One from a bigger screen is brought in, and is back where it was on that screen. */
export function boxOf(window: AppWindow, screen: Screen): Box {
  if (window.state === "maximized") return { x: 0, y: 0, ...screen };
  const half = Math.floor(screen.width / 2);
  if (window.state === "left") return { x: 0, y: 0, width: half, height: screen.height };
  if (window.state === "right") return { x: half, y: 0, width: screen.width - half, height: screen.height };
  const box = shrink(window.box, screen);
  const isReachable =
    box.x >= REACHABLE_WIDTH - box.width &&
    box.x <= screen.width - REACHABLE_WIDTH &&
    box.y >= 0 &&
    box.y <= screen.height - REACHABLE_HEIGHT;
  const isShrunk = box.width < window.box.width || box.height < window.box.height;
  if (isReachable && !isShrunk) return box;
  return {
    ...box,
    x: clamp(box.x, 0, screen.width - box.width),
    y: clamp(box.y, 0, screen.height - box.height),
  };
}

export function change(windows: AppWindow[], id: string, changes: Partial<AppWindow>): AppWindow[] {
  return windows.map((window) => (window.id === id ? { ...window, ...changes } : window));
}

function shrink(box: Box, screen: Screen): Box {
  return { ...box, width: Math.min(box.width, screen.width), height: Math.min(box.height, screen.height) };
}

function nextOrder(windows: AppWindow[]): number {
  return Math.max(0, ...windows.map((window) => window.order)) + 1;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

/** Starts again at the other side after `max`. */
function wrap(value: number, max: number): number {
  return value <= max ? Math.max(0, value) : value % (Math.max(0, max) + 1);
}
