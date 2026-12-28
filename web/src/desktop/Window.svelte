<script lang="ts">
  import { Copy, Minus, Square, X } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { type Snippet, untrack } from "svelte";
  import { type AppWindow, type Box, boxOf, type Edge, type Screen, type Side, stretch } from "./windows";

  export type Drop = Side | "maximized";

  type Props = {
    window: AppWindow;
    screen: Screen;
    active: boolean;
    /** Fills the screen and can't be moved. */
    fullScreen: boolean;
    layer: number;
    /** The app has a title bar of its own. */
    hasBar: boolean;
    children: Snippet;
    onfocus: () => void;
    onmove: (x: number, y: number) => void;
    onresize: (box: Box) => void;
    /** Dragged to an edge of the screen, which gives it that place when it is let go. */
    onhint: (drop: Drop | undefined) => void;
    /** Let go there. `before` is where it was. */
    ondrop: (drop: Drop, before: Box) => void;
    onminimize: () => void;
    onmaximize: () => void;
    onclose: () => void;
  };

  let {
    window,
    screen,
    active,
    fullScreen,
    layer,
    hasBar,
    children,
    onfocus,
    onmove,
    onresize,
    onhint,
    ondrop,
    onminimize,
    onmaximize,
    onclose,
  }: Props = $props();

  const EDGES: Edge[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];
  /** How close to the edge of the screen is at the edge. */
  const NEAR = 8;
  const isMaximized = $derived(window.state === "maximized");
  const box = $derived(fullScreen ? { x: 0, y: 0, ...screen } : boxOf(window, screen));

  let section: HTMLElement;

  // The keyboard goes where people work: into the window that comes to the top.
  $effect(() => {
    if (!active) return;
    untrack(() => {
      if (section.contains(document.activeElement)) return;
      (section.querySelector<HTMLElement>("[data-window-focus]") ?? section).focus({ preventScroll: true });
    });
  });

  /** Follows the pointer until it is let go. `end` gets whether that was on purpose. */
  function follow(target: HTMLElement, event: PointerEvent, drag: (event: PointerEvent) => void, end: (done: boolean) => void) {
    const stop = new AbortController();
    const finish = (done: boolean) => {
      stop.abort();
      end(done);
    };
    target.setPointerCapture(event.pointerId);
    target.addEventListener("pointermove", drag, stop);
    target.addEventListener("pointerup", () => finish(true), stop);
    target.addEventListener("pointercancel", () => finish(false), stop);
  }

  /** The title bar, when `event` is on it and not on something in it. */
  function barAt(event: Event): HTMLElement | undefined {
    const target = event.target as Element;
    if (fullScreen || target.closest("button, input, [data-slot=segmented-control]")) return undefined;
    return target.closest<HTMLElement>("[data-window-bar]") ?? undefined;
  }

  function startMove(event: PointerEvent) {
    const bar = barAt(event);
    if (event.button !== 0 || !bar) return;
    const start = box;
    const before = window.box;
    // One that fills the screen gets its own size back under the pointer.
    const ratio = (event.clientX - start.x) / start.width;
    const grabX = window.state === "normal" ? event.clientX - start.x : ratio * Math.min(before.width, screen.width);
    const grabY = event.clientY - start.y;
    const top = section.parentElement?.getBoundingClientRect().top ?? 0;
    let isMoving = false;
    let drop: Drop | undefined;
    follow(
      bar,
      event,
      (now) => {
        if (!isMoving && Math.hypot(now.clientX - event.clientX, now.clientY - event.clientY) < 4) return;
        isMoving = true;
        onmove(now.clientX - grabX, now.clientY - grabY);
        if (now.clientX < NEAR) drop = "left";
        else if (now.clientX >= screen.width - NEAR) drop = "right";
        else drop = now.clientY - top < NEAR ? "maximized" : undefined;
        onhint(drop);
      },
      (done) => {
        onhint(undefined);
        if (done && drop) ondrop(drop, before);
      },
    );
  }

  function startResize(event: PointerEvent, edge: Edge) {
    if (event.button !== 0) return;
    const start = box;
    follow(
      event.currentTarget as HTMLElement,
      event,
      (now) => onresize(stretch(start, edge, now.clientX - event.clientX, now.clientY - event.clientY)),
      () => {},
    );
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<section
  bind:this={section}
  aria-labelledby={`window-${window.id}`}
  tabindex="-1"
  class={{ active, filled: fullScreen || window.state !== "normal", own: hasBar }}
  hidden={window.minimized || (fullScreen && !active)}
  style:left={`${box.x}px`}
  style:top={`${box.y}px`}
  style:width={`${box.width}px`}
  style:height={`${box.height}px`}
  style:z-index={layer}
  style:--window-buttons={`calc(${fullScreen ? 2 : 3} * var(--window-button) + 9px)`}
  onpointerdowncapture={onfocus}
  onpointerdown={startMove}
  ondblclick={(event) => barAt(event) && onmaximize()}
  onfocusin={onfocus}
>
  <div class="bar" data-window-bar={hasBar ? undefined : ""}>
    <Button data-variant="ghost" aria-label="Close" title="Close" onclick={onclose}><X aria-hidden="true" /></Button>
    <Button data-variant="ghost" aria-label="Minimize" title="Minimize" onclick={onminimize}><Minus aria-hidden="true" /></Button>
    {#if !fullScreen}
      <Button
        data-variant="ghost"
        aria-label={isMaximized ? "Restore" : "Maximize"}
        title={isMaximized ? "Restore" : "Maximize"}
        onclick={onmaximize}
      >
        {#if isMaximized}<Copy aria-hidden="true" />{:else}<Square aria-hidden="true" />{/if}
      </Button>
    {/if}
    <h2 id={`window-${window.id}`}>{window.title}</h2>
  </div>
  <div class="content">{@render children()}</div>
  {#if !fullScreen && !isMaximized}
    {#each EDGES as edge (edge)}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class={`edge ${edge}`} onpointerdown={(event) => startResize(event, edge)}></div>
    {/each}
  {/if}
</section>

<style>
  section {
    --window-radius: 12px;
    --window-button: var(--size-sm);

    position: absolute;
    display: flex;
    flex-direction: column;
    border-radius: var(--window-radius);
    background: var(--surface-1);
    box-shadow: var(--shadow-2);
    outline: none;
  }
  section[hidden] {
    display: none;
  }
  .active {
    box-shadow: var(--shadow-3);
  }
  .filled {
    border-radius: 0;
  }
  .bar {
    display: flex;
    flex: none;
    align-items: center;
    height: 48px;
    padding-inline: 9px var(--space-4);
  }
  section :global([data-window-bar]) {
    touch-action: none;
    user-select: none;
  }
  /* Only its buttons are drawn, on top of the bar of the app. */
  .own > .bar {
    position: absolute;
    z-index: 1;
    top: 0;
    left: 0;
    padding-inline-end: 0;
  }
  .own h2 {
    position: absolute;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
  }
  .own > .content {
    border-radius: var(--window-radius);
  }
  .bar :global(button) {
    width: var(--window-button);
    height: var(--window-button);
    padding: 0;
    color: var(--muted);
  }
  .bar :global(button:hover) {
    color: var(--ink);
  }
  .bar :global(svg) {
    width: 14px;
    height: 14px;
  }
  h2 {
    flex: 1;
    margin-inline-start: var(--space-2);
    overflow: hidden;
    color: var(--muted);
    font-size: var(--text-md);
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .active h2 {
    color: var(--ink);
  }
  .content {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-radius: 0 0 var(--window-radius) var(--window-radius);
  }
  .filled .content {
    border-radius: 0;
  }
  .edge {
    z-index: 2;
    position: absolute;
    touch-action: none;
  }
  .n,
  .s {
    inset-inline: 8px;
    height: 8px;
    cursor: ns-resize;
  }
  .e,
  .w {
    inset-block: 8px;
    width: 8px;
    cursor: ew-resize;
  }
  .ne,
  .nw,
  .se,
  .sw {
    width: 14px;
    height: 14px;
  }
  .n,
  .ne,
  .nw {
    top: -4px;
  }
  .s,
  .se,
  .sw {
    bottom: -4px;
  }
  .e,
  .ne,
  .se {
    right: -4px;
  }
  .w,
  .nw,
  .sw {
    left: -4px;
  }
  .ne,
  .sw {
    cursor: nesw-resize;
  }
  .nw,
  .se {
    cursor: nwse-resize;
  }
  @media (pointer: coarse) {
    section {
      --window-button: var(--size-lg);
    }
  }
</style>
