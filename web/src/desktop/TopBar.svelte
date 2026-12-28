<script lang="ts">
  import { LogOut } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/svelte/menu";
  import { ThemeToggle } from "../design-system/custom/theme-toggle";
  import type { User } from "../lib/types";
  import { type App, appOf, apps } from "./apps";
  import { isDragging } from "./dragging";
  import { transfers } from "./transfers.svelte";
  import type { AppWindow } from "./windows";

  type Props = {
    user: User;
    windows: AppWindow[];
    activeId: string | undefined;
    onopen: (app: App) => void;
    /** A window's button was pressed. */
    onchoose: (id: string) => void;
    /** Files are held over a window's button. */
    onraise: (id: string) => void;
    onlogout: () => void;
  };

  let { user, windows, activeId, onopen, onchoose, onraise, onlogout }: Props = $props();

  const shown = $derived(windows.map((window) => ({ window, Icon: appOf(window.app)?.icon })));

  const HOLD_MS = 500;
  let holding: ReturnType<typeof setTimeout> | undefined;

  function hold(event: DragEvent, id: string) {
    clearTimeout(holding);
    if (isDragging(event)) holding = setTimeout(() => onraise(id), HOLD_MS);
  }
</script>

<header>
  {#each apps as app (app.id)}
    <Button data-variant="ghost" class="app" aria-label={`New ${app.name} window`} title={`New ${app.name} window`} onclick={() => onopen(app)}>
      <app.icon />
      {#if app.id === "transfers" && transfers.active.length > 0}
        <span class="count" aria-label={`${transfers.active.length} active`}>{transfers.active.length}</span>
      {/if}
    </Button>
  {/each}
  <nav aria-label="Windows">
    {#each shown as { window, Icon } (window.id)}
      <button
        type="button"
        class={["window", { active: window.id === activeId, minimized: window.minimized }]}
        aria-current={window.id === activeId ? "true" : undefined}
        title={window.title}
        onclick={() => onchoose(window.id)}
        ondragenter={(event) => hold(event, window.id)}
        ondragleave={() => clearTimeout(holding)}
        ondrop={() => clearTimeout(holding)}
      >
        {#if Icon}<span class="icon"><Icon /></span>{/if}
        <span class="title">{window.title}</span>
      </button>
    {/each}
  </nav>
  <ThemeToggle />
  <Menu onAction={onlogout}>
    <MenuTrigger data-variant="ghost">{user.username}</MenuTrigger>
    <MenuContent>
      <MenuItem value="log-out"><LogOut aria-hidden="true" />Log out</MenuItem>
    </MenuContent>
  </Menu>
</header>

<style>
  header {
    position: relative;
    z-index: 1;
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    height: 44px;
    padding-inline: var(--space-1);
    border-bottom: 1px solid var(--line-faint);
    background: var(--surface-1);
  }
  header :global(.app) {
    position: relative;
    width: var(--size);
    padding: 7px;
  }
  .count {
    position: absolute;
    top: 1px;
    right: 1px;
    min-width: 16px;
    height: 16px;
    padding-inline: 4px;
    border-radius: 8px;
    background: var(--ink);
    color: var(--surface-1);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    line-height: 16px;
  }
  header :global(.app svg) {
    width: 100%;
    height: 100%;
  }
  nav {
    display: flex;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  /* One target for what is dragged. */
  .window > * {
    pointer-events: none;
  }
  .window {
    display: flex;
    flex: 0 1 180px;
    align-items: center;
    justify-content: flex-start;
    gap: var(--space-2);
    min-width: 72px;
    height: var(--size);
    padding: 0 var(--space-3) 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    box-shadow: none;
    color: var(--ink);
    font: inherit;
    font-size: var(--text-sm);
    text-align: start;
  }
  .window:hover {
    background: color-mix(in oklab, var(--ink) 5%, transparent);
  }
  .window.active {
    background: color-mix(in oklab, var(--ink) 9%, transparent);
  }
  .window.minimized {
    color: var(--muted);
  }
  .icon {
    flex: none;
    display: flex;
    width: var(--size-icon);
  }
  .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @media (max-width: 699px) {
    .window {
      flex-shrink: 0;
      flex-basis: auto;
      max-width: 150px;
    }
  }
</style>
