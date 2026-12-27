import type { Component } from "svelte";
import Files from "../apps/files/Files.svelte";
import FilesIcon from "../apps/files/FilesIcon.svelte";
import { start } from "../apps/files/history";

/** What the component of an app gets. */
export type AppProps = {
  /** What it saved with `update`, or what it was opened with. */
  data: unknown;
  /** Whether it is the window on top. */
  active: boolean;
  update: (data: unknown) => void;
  setTitle: (title: string) => void;
  openWindow: (app: string, data: unknown) => void;
};

export type App = {
  id: string;
  name: string;
  icon: Component;
  component: Component<AppProps>;
  size: { width: number; height: number };
  /** What a new window starts with. */
  data: () => unknown;
};

export const apps: App[] = [
  { id: "files", name: "Files", icon: FilesIcon, component: Files, size: { width: 920, height: 560 }, data: () => start("/") },
];

export function appOf(id: string): App | undefined {
  return apps.find((app) => app.id === id);
}
