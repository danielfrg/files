<script lang="ts">
  import { Toast, ToastAction, ToastDescription, ToastRegion, ToastTitle } from "@ui-sdk/svelte/toast";
  import { type App, appOf, apps, launchers } from "../../desktop/apps";
  import Conflicts from "../../desktop/Conflicts.svelte";
  import Layout from "../../desktop/Layout.svelte";
  import { isFromComputer } from "../../desktop/dropped";
  import { load, save } from "../../desktop/saved";
  import { transfers } from "../../desktop/transfers.svelte";
  import { uploads } from "../../desktop/uploads.svelte";
  import TopBar from "../../desktop/TopBar.svelte";
  import Wallpaper from "../../desktop/Wallpaper.svelte";
  import Window, { type Drop } from "../../desktop/Window.svelte";
  import * as manager from "../../desktop/windows";
  import { logOut } from "../../lib/api";
  import type { User } from "../../lib/types";

  import { untrack } from "svelte";

  let { user }: { user: User } = $props();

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
      return app ? [{ window, App: app.component }] : [];
    }),
  );

  $effect(() => save(windows));

  function open(app: App, data = app.data()) {
    windows = manager.open(windows, app, data, screen);
  }

  $effect(() => untrack(() => transfers.look()));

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
    <TopBar {user} {windows} activeId={active?.id} onopen={open} onchoose={choose} onraise={(id) => (windows = manager.focus(windows, id))} onlogout={leave} />
    <main bind:clientWidth={width} bind:clientHeight={height}>
      <Wallpaper />
      <ul>
        {#each launchers as app (app.id)}
          <li>
            <button type="button" onclick={() => open(app)}>
              <span><app.icon /></span>
              {app.name}
            </button>
          </li>
        {/each}
      </ul>
      {#if hint}<div class={`hint ${hint}`}></div>{/if}
      {#each shown as { window, App } (window.id)}
          <Window
            {window}
            {screen}
            active={window.id === active?.id}
            fullScreen={isPhone}
            layer={window.order}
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
              openWindow={(id, data) => {
                const other = appOf(id);
                if (other) open(other, data);
              }}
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
    /* Windows are above each other in here, and never above the menus of the top bar. */
    isolation: isolate;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
  ul {
    position: absolute;
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: var(--space-4);
    list-style: none;
  }
  li button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    width: 88px;
    height: auto;
    padding: var(--space-2);
    border: 0;
    border-radius: var(--radius-surface);
    background: none;
    box-shadow: none;
    color: var(--ink);
    font: inherit;
    font-size: var(--text-sm);
  }
  li button:hover {
    background: color-mix(in oklab, var(--ink) 7%, transparent);
  }
  li span {
    width: 52px;
    height: 52px;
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
