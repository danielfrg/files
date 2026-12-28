<script lang="ts">
  import { Toast, ToastAction, ToastDescription, ToastRegion, ToastTitle } from "@ui-sdk/svelte/toast";
  import { appOf, apps } from "../../desktop/apps";
  import { nameOf, parent, start } from "../../apps/files/history";
  import { viewOf } from "../../apps/viewer/view";
  import Conflicts from "../../desktop/Conflicts.svelte";
  import Layout from "../../desktop/Layout.svelte";
  import { desktop } from "../../desktop/desktop.svelte";
  import { isFromComputer } from "../../desktop/dropped";
  import Icons from "../../desktop/Icons.svelte";
  import { load, save } from "../../desktop/saved";
  import { transfers } from "../../desktop/transfers.svelte";
  import { uploads } from "../../desktop/uploads.svelte";
  import TopBar from "../../desktop/TopBar.svelte";
  import Window, { type Drop } from "../../desktop/Window.svelte";
  import * as manager from "../../desktop/windows";
  import { logOut } from "../../lib/api";
  import type { Match, User } from "../../lib/types";

  import { untrack } from "svelte";

  /** `folders` are those on the desktop. Null until they are chosen. */
  let { user, folders }: { user: User; folders: string[] | null } = $props();

  let windows = $state.raw(load(apps.map((app) => app.id)));
  let width = $state(innerWidth);
  let height = $state(innerHeight);
  const screen = $derived({ width, height });
  /** One window at a time, over the whole screen. */
  const isPhone = $derived(width < 700);
  const active = $derived(manager.topWindow(windows));
  let hint = $state<Drop>();
  const shown = $derived(
    windows.flatMap((window) => {
      const app = appOf(window.app);
      return app ? [{ window, App: app.component, hasBar: app.hasBar ?? false }] : [];
    }),
  );

  $effect(() => save(windows));

  function open(id: string, data?: unknown) {
    const app = appOf(id);
    if (app) windows = manager.open(windows, app, data ?? app.data(), screen);
  }

  /** Something that was searched for: a file that can't be shown is chosen in its folder. */
  function openFound({ path, kind }: Match) {
    if (kind === "folder") open("files", start(path));
    else if (kind === "file" && viewOf(nameOf(path))) open("viewer", path);
    else open("files", { ...start(parent(path)), wanted: nameOf(path) });
  }

  /** There is one Settings window. */
  function openSettings(tab?: string) {
    const there = windows.find((window) => window.app === "settings");
    if (!there) return open("settings", tab);
    if (tab) windows = manager.change(windows, there.id, { data: tab });
    windows = manager.focus(windows, there.id);
  }

  $effect(() =>
    untrack(() => {
      transfers.look();
      void desktop.start(folders);
    }),
  );

  function choose(id: string) {
    windows = active?.id === id ? manager.minimize(windows, id) : manager.focus(windows, id);
  }

  function drop(id: string, place: Drop, before: manager.Box) {
    windows = manager.change(windows, id, { state: place, box: before });
  }

  /** Next to a folder, the browser would leave the desktop and open the file. */
  function refuse(event: DragEvent) {
    if (event.defaultPrevented || !event.dataTransfer || !isFromComputer(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "none";
  }

  async function leave() {
    await logOut();
    location.assign("/login");
  }
</script>

<svelte:window
  onfocus={() => transfers.look()}
  ondragover={refuse}
  ondrop={refuse}
  onbeforeunload={(event) => {
    if (uploads.active.length > 0) event.preventDefault();
  }}
/>
<svelte:head><title>Files</title></svelte:head>

<Layout>
  <div class="desktop">
    <TopBar
      {user}
      {windows}
      activeId={active?.id}
      onnew={() => open("files")}
      onfound={openFound}
      onsettings={() => openSettings()}
      onchoose={choose}
      onraise={(id) => (windows = manager.focus(windows, id))}
      onlogout={leave}
    />
    <main bind:clientWidth={width} bind:clientHeight={height}>
      <Icons onopen={(path) => open("files", start(path))} ontrash={() => open("trash")} onchoose={() => openSettings("desktop")} />
      {#if hint}<div class={`hint ${hint}`}></div>{/if}
      {#each shown as { window, App, hasBar } (window.id)}
          <Window
            {window}
            {screen}
            active={window.id === active?.id}
            fullScreen={isPhone}
            layer={window.order}
            {hasBar}
            onfocus={() => (windows = manager.focus(windows, window.id))}
            onmove={(x, y) => (windows = manager.move(windows, window.id, x, y, screen))}
            onresize={(box) => (windows = manager.resize(windows, window.id, box))}
            onhint={(place) => (hint = place)}
            ondrop={(place, before) => drop(window.id, place, before)}
            onminimize={() => (windows = manager.minimize(windows, window.id))}
            onmaximize={() => (windows = manager.toggleMaximized(windows, window.id))}
            onclose={() => (windows = manager.close(windows, window.id))}
          >
            <App
              {user}
              data={window.data}
              active={window.id === active?.id}
              update={(data) => (windows = manager.change(windows, window.id, { data }))}
              setTitle={(title) => (windows = manager.change(windows, window.id, { title }))}
              openWindow={open}
            />
          </Window>
      {/each}
    </main>
  </div>
  <Conflicts />
  <ToastRegion>
    <Toast>
      <div data-slot="stack">
        <ToastTitle />
        <ToastDescription />
      </div>
      <ToastAction />
    </Toast>
  </ToastRegion>
</Layout>

<style>
  /* What is under the pointer while files are dragged. It is on the page only for a moment. */
  :global(.drag-image) {
    position: fixed;
    top: -100px;
    left: 0;
    max-width: 260px;
    padding: var(--space-1) var(--space-3);
    overflow: hidden;
    border-radius: var(--radius-control);
    background: var(--ink);
    color: var(--surface-1);
    font-size: var(--text-sm);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .desktop {
    display: flex;
    flex-direction: column;
    height: 100dvh;
    user-select: none;
    -webkit-user-select: none;
  }
  main {
    position: relative;
    display: flex;
    /* Windows are above each other in here, and never above the menus of the top bar. */
    isolation: isolate;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
  .hint {
    position: absolute;
    z-index: 1000000;
    inset: 0;
    border: 2px solid var(--accent);
    background: color-mix(in oklab, var(--accent) 14%, transparent);
    pointer-events: none;
  }
  .hint.left {
    right: 50%;
  }
  .hint.right {
    left: 50%;
  }
</style>
