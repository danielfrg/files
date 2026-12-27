<script lang="ts">
  import { ArrowLeft, ArrowRight, ArrowUp, LayoutGrid, List, RefreshCw } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/svelte/segmented-control";
  import { onDestroy, tick, untrack } from "svelte";
  import type { AppProps } from "../../desktop/apps";
  import { listFolder } from "../../lib/api";
  import { formatCount, formatSize } from "../../lib/format";
  import type { Entry, Sort } from "../../lib/types";
  import { Folder } from "./folder.svelte";
  import FolderTree from "./FolderTree.svelte";
  import { asView, back, current, forward, type History, join, nameOf, parent, visit } from "./history";
  import Items from "./Items.svelte";
  import PathBar from "./PathBar.svelte";
  import { choose, none } from "./selection";

  let { data, active, update, setTitle }: AppProps = $props();

  const view = $derived(asView(data));
  const path = $derived(current(view.history));
  const sort = $derived(view.sort);
  const descending = $derived(view.descending);
  const folder = new Folder();
  let selection = $state.raw(none);
  let tree = $state<FolderTree>();
  /** The folder that was open before. */
  let last = "";
  /** What to choose when the entries are there. */
  let wanted = "";

  $effect(() => {
    folder.open(path, sort, descending);
    untrack(() => {
      selection = none;
      wanted = last !== path && parent(last) === path ? nameOf(last) : "";
      last = path;
      setTitle(nameOf(path));
    });
  });
  // Going up chooses the folder one comes from.
  $effect(() => {
    if (folder.status !== "ready" || !wanted) return;
    const index = folder.entries.findIndex((entry) => entry?.name === wanted);
    wanted = "";
    if (index >= 0) selection = choose(none, index);
  });
  onDestroy(() => folder.close());

  let root: HTMLElement;

  /** What had the keyboard can be gone, like the list when a folder is empty. Then the contents get it. */
  async function keepKeyboard() {
    await tick();
    if (!active || document.activeElement !== document.body) return;
    root.querySelector<HTMLElement>("[data-window-focus]")?.focus({ preventScroll: true });
  }

  $effect(() => {
    void [path, folder.status, folder.entries];
    untrack(() => void keepKeyboard());
  });

  /** How much is chosen, when it is only files and all of them are known. */
  const chosenSize = $derived.by(() => {
    let size = 0;
    for (const index of selection.chosen) {
      const entry = folder.entries[index];
      if (entry?.kind !== "file") return undefined;
      size += entry.size;
    }
    return formatSize(size);
  });

  function go(history: History) {
    update({ ...view, history });
  }

  function open(entry: Entry) {
    if (entry.kind === "folder" && entry.openable) go(visit(view.history, join(path, entry.name)));
  }

  function sortBy(by: Sort) {
    // The newest and the largest are what one looks for.
    const isDown = by === sort ? !descending : by === "size" || by === "modified";
    update({ ...view, sort: by, descending: isDown });
  }

  function refresh() {
    selection = none;
    folder.refresh();
    tree?.refresh();
  }

  /** To the closest folder that is still there. */
  async function leave() {
    let to = parent(path);
    while (to !== "/") {
      const isThere = await listFolder(to, { limit: 1 }).then(
        () => true,
        () => false,
      );
      if (isThere) break;
      to = parent(to);
    }
    go(visit(view.history, to));
  }

  function key(event: KeyboardEvent) {
    if ((event.target as Element).closest("input")) return;
    const isUp = event.key === "Backspace" || (event.key === "ArrowUp" && (event.altKey || event.metaKey));
    if (isUp) go(visit(view.history, parent(path)));
    else if (event.altKey && event.key === "ArrowLeft") go(back(view.history));
    else if (event.altKey && event.key === "ArrowRight") go(forward(view.history));
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div bind:this={root} class="files" onkeydowncapture={key}>
  <div class="tools">
    <Button data-variant="ghost" aria-label="Back" title="Back" disabled={view.history.index === 0} onclick={() => go(back(view.history))}>
      <ArrowLeft aria-hidden="true" />
    </Button>
    <Button
      data-variant="ghost"
      aria-label="Forward"
      title="Forward"
      disabled={view.history.index === view.history.paths.length - 1}
      onclick={() => go(forward(view.history))}
    >
      <ArrowRight aria-hidden="true" />
    </Button>
    <Button data-variant="ghost" aria-label="Up" title="Up" disabled={path === "/"} onclick={() => go(visit(view.history, parent(path)))}>
      <ArrowUp aria-hidden="true" />
    </Button>
    <PathBar {path} onvisit={(to) => go(visit(view.history, to))} onclose={keepKeyboard} />
    <Button data-variant="ghost" aria-label="Refresh" title="Refresh" onclick={refresh}><RefreshCw aria-hidden="true" /></Button>
    <SegmentedControl aria-label="View" value={view.view} onValueChange={(value) => update({ ...view, view: value === "grid" ? "grid" : "list" })}>
      <SegmentedControlIndicator />
      <SegmentedControlItem value="list" aria-label="List" title="List"><List aria-hidden="true" /></SegmentedControlItem>
      <SegmentedControlItem value="grid" aria-label="Grid" title="Grid"><LayoutGrid aria-hidden="true" /></SegmentedControlItem>
    </SegmentedControl>
  </div>
  <div class="body">
    <div class="tree"><FolderTree bind:this={tree} {path} onvisit={(to) => go(visit(view.history, to))} /></div>
    <div class="contents">
      {#if folder.problem && folder.status === "failed"}
        <div class="message" tabindex="-1" data-window-focus>
          {#if folder.problem.code === "not_allowed"}
            <p>You can't open this folder</p>
          {:else if folder.problem.code === "not_found" && path !== "/"}
            <p>This folder isn't there any more</p>
            <Button onclick={leave}>Open the folder above</Button>
          {:else}
            <p>{folder.problem.message}</p>
            <Button onclick={refresh}>Try again</Button>
          {/if}
        </div>
      {:else if folder.status === "ready" && folder.entries.length === 0}
        <div class="message" tabindex="-1" data-window-focus><p>This folder is empty</p></div>
      {:else}
        <Items
          place={`${sort} ${descending} ${path}`}
          entries={folder.entries}
          isLoading={folder.status === "loading"}
          view={view.view}
          {sort}
          {descending}
          {selection}
          {active}
          onselect={(next) => (selection = next)}
          onopen={open}
          onsort={sortBy}
          onshow={(first, last) => folder.need(first, last)}
        />
      {/if}
    </div>
  </div>
  <footer>
    {#if folder.status === "ready"}
      <span>{formatCount(folder.entries.length)}</span>
      {#if selection.chosen.size > 0}
        <span>{selection.chosen.size.toLocaleString("en")} selected{chosenSize ? `, ${chosenSize}` : ""}</span>
      {/if}
    {/if}
  </footer>
</div>

<style>
  .files {
    display: flex;
    flex-direction: column;
    height: 100%;
    container: files / inline-size;
  }
  .tools {
    display: flex;
    flex: none;
    align-items: center;
    gap: 2px;
    padding: 0 var(--space-2) var(--space-2);
    border-bottom: 1px solid var(--line-faint);
  }
  .tools > :global([data-slot="button"]) {
    width: var(--size-sm);
    height: var(--size-sm);
    padding: 0;
  }
  .tools > :global(:nth-child(3)),
  .tools > :global(:nth-child(4)) {
    margin-inline-end: 6px;
  }
  .tools :global([data-slot="segmented-control"]) {
    height: var(--size-sm);
    margin-inline-start: 6px;
  }
  .body {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .tree {
    flex: none;
    width: 216px;
    overflow: auto;
    border-inline-end: 1px solid var(--line-faint);
    scrollbar-color: var(--line) transparent;
    scrollbar-width: thin;
  }
  .tree :global([data-slot="tree"]) {
    width: 100%;
    border-radius: 0;
    box-shadow: none;
    font-size: var(--text-sm);
  }
  .tree :global([data-slot="tree-label"]) {
    height: 30px;
  }
  .contents {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .message {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
    padding: var(--space-6);
    color: var(--muted);
    text-align: center;
    outline: none;
  }
  footer {
    display: flex;
    flex: none;
    justify-content: space-between;
    height: 28px;
    padding: 4px var(--space-4);
    border-top: 1px solid var(--line-faint);
    color: var(--muted);
    font-size: var(--text-xs);
    font-variant-numeric: tabular-nums;
  }
  @container files (max-width: 640px) {
    .tree {
      display: none;
    }
  }
  @container files (max-width: 500px) {
    .tools {
      flex-wrap: wrap;
      row-gap: var(--space-2);
    }
    .tools > :global(:is(nav, form)) {
      flex-basis: 100%;
      order: 1;
    }
    .tools > :global([aria-label="Refresh"]) {
      margin-inline-start: auto;
    }
  }
  @media (pointer: coarse) {
    .tools > :global([data-slot="button"]) {
      width: var(--size-lg);
      height: var(--size-lg);
    }
  }
</style>
