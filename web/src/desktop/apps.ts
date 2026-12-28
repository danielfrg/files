import type { Component } from "svelte";
import Files from "../apps/files/Files.svelte";
import FilesIcon from "../apps/files/FilesIcon.svelte";
import { start } from "../apps/files/history";
import Settings from "../apps/settings/Settings.svelte";
import SettingsIcon from "../apps/settings/SettingsIcon.svelte";
import Trash from "../apps/trash/Trash.svelte";
import TrashIcon from "../apps/trash/TrashIcon.svelte";
import Viewer from "../apps/viewer/Viewer.svelte";
import ViewerIcon from "../apps/viewer/ViewerIcon.svelte";
import type { User } from "../lib/types";

/** What the component of an app gets. */
export type AppProps = {
  user: User;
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
  /** Only opened by other apps, with something to show. */
  isHidden?: boolean;
};

export const apps: App[] = [
  { id: "files", name: "Files", icon: FilesIcon, component: Files, size: { width: 920, height: 560 }, data: () => start("/") },
  { id: "trash", name: "Trash", icon: TrashIcon, component: Trash, size: { width: 760, height: 460 }, data: () => null },
  { id: "settings", name: "Settings", icon: SettingsIcon, component: Settings, size: { width: 680, height: 540 }, data: () => "tokens" },
  { id: "viewer", name: "Viewer", icon: ViewerIcon, component: Viewer, size: { width: 860, height: 620 }, data: () => "", isHidden: true },
];

/** What people can start. */
export const launchers = apps.filter((app) => !app.isHidden);

export function appOf(id: string): App | undefined {
  return apps.find((app) => app.id === id);
}
