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
  function follow(event: PointerEvent, drag: (event: PointerEvent) => void, end: (done: boolean) => void) {
    const target = event.currentTarget as HTMLElement;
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

  function startMove(event: PointerEvent) {
    if (event.button !== 0 || fullScreen || (event.target as Element).closest("button")) return;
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
      event,
      (now) => onresize(stretch(start, edge, now.clientX - event.clientX, now.clientY - event.clientY)),
      () => {},
    );
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<section
  bind:this={section}
  aria-labelledby={`window-${window.id}`}
  tabindex="-1"
  class={{ active, filled: fullScreen || window.state !== "normal" }}
  hidden={window.minimized || (fullScreen && !active)}
  style:left={`${box.x}px`}
  style:top={`${box.y}px`}
  style:width={`${box.width}px`}
  style:height={`${box.height}px`}
  style:z-index={layer}
  onpointerdowncapture={onfocus}
  onfocusin={onfocus}
>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="bar"
    onpointerdown={startMove}
    ondblclick={(event) => {
      if (!fullScreen && !(event.target as Element).closest("button")) onmaximize();
    }}
  >
    <h2 id={`window-${window.id}`}>{window.title}</h2>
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
    <Button data-variant="ghost" aria-label="Close" title="Close" onclick={onclose}><X aria-hidden="true" /></Button>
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
    position: absolute;
    display: flex;
    flex-direction: column;
    border-radius: var(--radius-surface);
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
    height: 40px;
    padding-inline: var(--space-4) 5px;
    touch-action: none;
    user-select: none;
  }
  .bar :global(button) {
    width: var(--size-sm);
    height: var(--size-sm);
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
    border-radius: 0 0 var(--radius-surface) var(--radius-surface);
  }
  .filled .content {
    border-radius: 0;
  }
  .edge {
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
    .bar {
      height: 44px;
    }
    .bar :global(button) {
      width: var(--size-lg);
      height: var(--size-lg);
    }
  }
</style>
