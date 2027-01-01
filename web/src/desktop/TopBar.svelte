<script lang="ts">
  import { LogOut, Settings } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/svelte/menu";
  import { ThemeToggle } from "../design-system/custom/theme-toggle";
  import type { Match, User } from "../lib/types";
  import Icon from "../icons/Icon.svelte";
  import Logo from "../components/Logo.svelte";
  import { appOf } from "./apps";
  import { isDragging } from "./dragging";
  import { isFromComputer } from "./dropped";
  import Search from "./Search.svelte";
  import TransfersButton from "./TransfersButton.svelte";
  import type { AppWindow } from "./windows";

  type Props = {
    user: User;
    windows: AppWindow[];
    activeId: string | undefined;
    /** A new Files window. */
    onnew: () => void;
    onfound: (match: Match) => void;
    onsettings: () => void;
    /** A window's button was pressed. */
    onchoose: (id: string) => void;
    /** Files are held over a window's button. */
    onraise: (id: string) => void;
    onlogout: () => void;
  };

  let { user, windows, activeId, onnew, onfound, onsettings, onchoose, onraise, onlogout }: Props = $props();

  const shown = $derived(windows.map((window) => ({ window, icon: appOf(window.app)?.icon })));
  let logo = $state<Logo>();

  const HOLD_MS = 500;
  let holding: ReturnType<typeof setTimeout> | undefined;

  function hold(event: DragEvent, id: string) {
    clearTimeout(holding);
    if (isDragging(event) || isFromComputer(event)) holding = setTimeout(() => onraise(id), HOLD_MS);
  }
</script>

<header>
  <div class="group windows">
    <Button
      data-variant="ghost"
      class="square logo-btn"
      aria-label="New Files window"
      title="New Files window"
      onclick={() => {
        logo?.animate();
        onnew();
      }}
    >
      <Logo bind:this={logo} interactive={false} size={26} />
    </Button>
    <nav aria-label="Windows">
      {#each shown as { window, icon } (window.id)}
        <button
          type="button"
          class={["window", { active: window.id === activeId, minimized: window.minimized }]}
          aria-current={window.id === activeId ? "true" : undefined}
          title={window.minimized ? `${window.title} (minimized)` : window.title}
          onclick={() => onchoose(window.id)}
          ondragenter={(event) => hold(event, window.id)}
          ondragleave={() => clearTimeout(holding)}
          ondrop={() => clearTimeout(holding)}
        >
          {#if icon}<Icon shape={icon} />{/if}
          <span class="title">{window.title}</span>
        </button>
      {/each}
    </nav>
  </div>
  <Search onopen={onfound} />
  <div class="group">
    <TransfersButton />
    <ThemeToggle />
    <Menu onAction={(value) => (value === "settings" ? onsettings() : onlogout())}>
      <MenuTrigger data-variant="ghost" class="user" aria-label={user.username} title={user.username}>
        <span>{user.username.slice(0, 1).toUpperCase()}</span>
      </MenuTrigger>
      <MenuContent align="end" sideOffset={10}>
        <MenuItem value="settings"><Settings aria-hidden="true" />Settings</MenuItem>
        <MenuItem value="log-out"><LogOut aria-hidden="true" />Log out</MenuItem>
      </MenuContent>
    </Menu>
  </div>
</header>

<style>
  header {
    position: relative;
    z-index: 1;
    display: grid;
    flex: none;
    grid-template-columns: minmax(0, 1fr) minmax(0, 360px) minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2);
  }
  .group {
    display: flex;
    align-items: center;
    justify-self: end;
    gap: 2px;
    max-width: 100%;
    height: 44px;
    padding-inline: var(--space-1);
    border-radius: 10px;
    background: var(--surface-1);
    box-shadow: var(--shadow-2);
  }
  .windows {
    justify-self: start;
  }
  header :global(.square) {
    flex: none;
    width: var(--size);
    padding: 0;
  }
  header :global(.square.logo-btn) {
    overflow: visible;
  }
  header :global([data-slot="menu-trigger"].user) {
    width: var(--size);
    padding: 0;
  }
  header :global(.user > span) {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--ink);
    color: var(--surface-1);
    font-size: var(--text-xs);
    font-weight: 600;
  }
  nav {
    display: flex;
    gap: 2px;
    min-width: 0;
    overflow-x: auto;
    border-radius: var(--radius-control);
    scrollbar-width: none;
  }
  /* One target for what is dragged. */
  .window > :global(*) {
    pointer-events: none;
  }
  .window {
    display: flex;
    flex: 0 1 auto;
    align-items: center;
    justify-content: flex-start;
    gap: var(--space-2);
    min-width: 72px;
    max-width: 180px;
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
    background: color-mix(in oklab, var(--ink) 14%, transparent);
  }
  /* No color: it isn't on the desktop. */
  .window.minimized {
    color: var(--muted);
  }
  .window.minimized > :global(svg) {
    opacity: 0.55;
    fill: var(--muted);
  }
  .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @media (max-width: 699px) {
    header {
      grid-template-columns: minmax(0, 1fr) auto auto;
      gap: var(--space-2);
    }
    .window {
      flex-shrink: 0;
      max-width: 150px;
    }
  }
</style>
