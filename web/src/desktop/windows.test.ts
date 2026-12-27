import { describe, expect, test } from "vitest";
import {
  type AppWindow,
  boxOf,
  close,
  focus,
  minimize,
  move,
  open,
  resize,
  snap,
  stretch,
  toggleMaximized,
  topWindow,
} from "./windows";

const screen = { width: 1280, height: 720 };
const app = { id: "files", name: "Files", size: { width: 800, height: 500 } };

function openThree(): [AppWindow, AppWindow, AppWindow] {
  return open(open(open([], app, "a", screen), app, "b", screen), app, "c", screen) as [AppWindow, AppWindow, AppWindow];
}

function find(windows: AppWindow[], id: string): AppWindow {
  const found = windows.find((window) => window.id === id);
  if (!found) throw new Error(`There is no window ${id}`);
  return found;
}

describe("opening and closing", () => {
  test("a new window is on top, a bit down and right of the last one", () => {
    const [first, second, third] = openThree();
    expect(topWindow(openThree())?.data).toBe("c");
    expect(new Set([first.id, second.id, third.id]).size).toBe(3);
    expect(second.box).toEqual({ ...first.box, x: first.box.x + 32, y: first.box.y + 32 });
  });

  test("many windows all stay on the screen", () => {
    let windows: AppWindow[] = [];
    for (let i = 0; i < 40; i++) windows = open(windows, app, i, screen);
    for (const { box } of windows) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(screen.width);
      expect(box.y + box.height).toBeLessThanOrEqual(screen.height);
    }
  });

  test("closing the top one leaves the next on top", () => {
    const windows = focus(openThree(), "1");
    expect(topWindow(windows)?.id).toBe("1");
    expect(topWindow(close(windows, "1"))?.id).toBe("3");
  });

  test("a new window never gets the id of one that is open", () => {
    const windows = open(close(openThree(), "1"), app, "d", screen);
    expect(new Set(windows.map((window) => window.id)).size).toBe(3);
  });
});

describe("minimizing", () => {
  test("the next window is on top, and focusing brings it back as it was", () => {
    let windows = toggleMaximized(openThree(), "3");
    windows = minimize(windows, "3");
    expect(topWindow(windows)?.id).toBe("2");
    windows = focus(windows, "3");
    expect(topWindow(windows)?.id).toBe("3");
    expect(find(windows, "3").state).toBe("maximized");
  });

  test("with all of them minimized none is on top", () => {
    expect(topWindow(minimize(open([], app, "a", screen), "1"))).toBeUndefined();
  });
});

describe("maximizing and snapping", () => {
  test("maximizing twice brings back the size from before", () => {
    const before = openThree();
    const maximized = toggleMaximized(before, "2");
    expect(boxOf(find(maximized, "2"), screen)).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
    const after = toggleMaximized(maximized, "2");
    expect(boxOf(find(after, "2"), screen)).toEqual(boxOf(find(before, "2"), screen));
  });

  test("snapped windows take half of the screen, whatever its size is", () => {
    const windows = snap(snap(openThree(), "1", "left"), "2", "right");
    expect(boxOf(find(windows, "1"), screen)).toEqual({ x: 0, y: 0, width: 640, height: 720 });
    expect(boxOf(find(windows, "2"), { width: 1001, height: 600 })).toEqual({ x: 500, y: 0, width: 501, height: 600 });
  });

  test("dragging a snapped window gives it back its size", () => {
    const windows = move(snap(openThree(), "1", "left"), "1", 100, 50, screen);
    expect(find(windows, "1").state).toBe("normal");
    expect(boxOf(find(windows, "1"), screen)).toEqual({ x: 100, y: 50, width: 800, height: 500 });
  });
});

describe("moving and resizing", () => {
  test("the title bar can always be reached", () => {
    const at = (x: number, y: number) => boxOf(find(move(openThree(), "1", x, y, screen), "1"), screen);
    expect(at(-5000, -5000)).toMatchObject({ x: 120 - 800, y: 0 });
    expect(at(5000, 5000)).toMatchObject({ x: 1280 - 120, y: 720 - 40 });
  });

  test("a window doesn't get smaller than 360 by 240, and its other side stays where it is", () => {
    const box = { x: 100, y: 100, width: 800, height: 500 };
    expect(stretch(box, "se", -5000, -5000)).toEqual({ x: 100, y: 100, width: 360, height: 240 });
    expect(stretch(box, "nw", 5000, 5000)).toEqual({ x: 540, y: 360, width: 360, height: 240 });
    expect(stretch(box, "e", 50, 50)).toEqual({ ...box, width: 850 });
    expect(stretch(box, "n", 50, -200)).toEqual({ ...box, y: 0, height: 600 });
  });

  test("a resized window is a normal one", () => {
    const box = { x: 1, y: 2, width: 500, height: 400 };
    const windows = resize(toggleMaximized(openThree(), "1"), "1", box);
    expect(find(windows, "1")).toMatchObject({ state: "normal", box });
  });

  test("a window from a bigger screen is brought in and shrunk", () => {
    const far = { ...openThree()[0], box: { x: 3000, y: 2000, width: 800, height: 500 } };
    expect(boxOf(far, screen)).toEqual({ x: 480, y: 220, width: 800, height: 500 });
    const large = { ...far, box: { x: 10, y: 10, width: 3000, height: 2000 } };
    expect(boxOf(large, screen)).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
    // What someone moved partly out on purpose stays there.
    const partly = { ...far, box: { x: -100, y: 10, width: 800, height: 500 } };
    expect(boxOf(partly, screen)).toEqual(partly.box);
  });
});
