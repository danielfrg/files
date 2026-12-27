<script lang="ts">
  import { ArrowDown, ArrowUp } from "@lucide/svelte";
  import { untrack } from "svelte";
  import { formatDate, formatSize, kindOf } from "../../lib/format";
  import type { Entry, Sort } from "../../lib/types";
  import EntryIcon from "./EntryIcon.svelte";
  import { all, choose, none, type Selection } from "./selection";

  type Props = {
    /** Changes when other entries are shown, which start at the top. */
    place: string;
    entries: (Entry | undefined)[];
    isLoading: boolean;
    view: "list" | "grid";
    sort: Sort;
    descending: boolean;
    selection: Selection;
    active: boolean;
    onselect: (selection: Selection) => void;
    onopen: (entry: Entry) => void;
    onsort: (sort: Sort) => void;
    /** These are shown, and have to be loaded. */
    onshow: (first: number, last: number) => void;
  };

  let { place, entries, isLoading, view, sort, descending, selection, active, onselect, onopen, onsort, onshow }: Props =
    $props();

  const COLUMNS: { sort: Sort; label: string }[] = [
    { sort: "name", label: "Name" },
    { sort: "size", label: "Size" },
    { sort: "modified", label: "Modified" },
    { sort: "kind", label: "Kind" },
  ];
  const id = $props.id();
  const isTouch = matchMedia("(pointer: coarse)").matches;
  const PADDING = 6;
  const CELL_WIDTH = 116;
  /** Rows drawn above and below what can be seen. */
  const SPARE = 6;

  let list: HTMLElement;
  let width = $state(0);
  let height = $state(0);
  let scrolled = $state(0);
  let pointer = "mouse";

  const rowHeight = $derived(view === "grid" ? 112 : isTouch ? 44 : 32);
  const perRow = $derived(view === "grid" ? Math.max(1, Math.floor((width - 2 * PADDING) / CELL_WIDTH)) : 1);
  // While nothing is known, as many as fit.
  const total = $derived(isLoading ? Math.ceil(height / rowHeight) * perRow : entries.length);
  const first = $derived(Math.max(0, Math.floor(scrolled / rowHeight) - SPARE) * perRow);
  const last = $derived(Math.min(total, (Math.ceil((scrolled + height) / rowHeight) + SPARE) * perRow) - 1);
  const shown = $derived(
    Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => ({ index: first + i, entry: entries[first + i] })),
  );

  $effect(() => {
    void place;
    list.scrollTop = 0;
    // What was pressed to get here can be gone, and the keyboard with it.
    if (untrack(() => active) && document.activeElement === document.body) list.focus({ preventScroll: true });
  });
  $effect(() => {
    void entries;
    if (last >= first) onshow(first, last);
  });
  // Also when it was chosen by something else, like the folder one came from.
  $effect(() => {
    const cursor = selection.cursor;
    if (cursor >= 0) untrack(() => reveal(cursor));
  });

  function reveal(index: number) {
    const top = Math.floor(index / perRow) * rowHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + rowHeight + 2 * PADDING > list.scrollTop + height) list.scrollTop = top + rowHeight + 2 * PADDING - height;
  }

  function press(event: MouseEvent, index: number, entry: Entry | undefined) {
    event.stopPropagation();
    if (pointer === "touch" && entry?.kind === "folder") return onopen(entry);
    onselect(choose(selection, index, { range: event.shiftKey, toggle: event.metaKey || event.ctrlKey }));
  }

  function key(event: KeyboardEvent) {
    const isCommand = event.metaKey || event.ctrlKey;
    if (isCommand && event.key === "a") {
      event.preventDefault();
      return onselect(all(selection, entries.length));
    }
    if (isCommand || event.altKey) return;
    const { cursor } = selection;
    if (event.key === "Enter") {
      const entry = entries[cursor];
      if (entry) onopen(entry);
      return;
    }
    if (event.key === "Escape") return onselect(none);
    if (event.key === " ") {
      event.preventDefault();
      if (cursor >= 0) onselect(choose(selection, cursor, { toggle: true }));
      return;
    }
    const page = Math.max(1, Math.floor(height / rowHeight) - 1) * perRow;
    const steps: Record<string, number> = {
      ArrowDown: perRow,
      ArrowUp: -perRow,
      PageDown: page,
      PageUp: -page,
      Home: -entries.length,
      End: entries.length,
      ...(view === "grid" && { ArrowRight: 1, ArrowLeft: -1 }),
    };
    const step = steps[event.key];
    if (step === undefined || entries.length === 0) return;
    event.preventDefault();
    const next = cursor < 0 ? (event.key === "End" ? entries.length - 1 : 0) : cursor + step;
    onselect(choose(selection, Math.max(0, Math.min(next, entries.length - 1)), { range: event.shiftKey }));
  }
</script>

{#if view === "list"}
  <div class="headings columns">
    {#each COLUMNS as column (column.sort)}
      {@render heading(column.sort, column.label)}
    {/each}
  </div>
{/if}
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div
  bind:this={list}
  bind:clientWidth={width}
  bind:clientHeight={height}
  class={["items", view, { active }]}
  role="listbox"
  aria-label="Contents"
  aria-multiselectable="true"
  aria-busy={isLoading}
  aria-activedescendant={selection.cursor >= 0 ? `${id}-${selection.cursor}` : undefined}
  tabindex="0"
  data-window-focus
  onscroll={() => (scrolled = list.scrollTop)}
  onpointerdown={(event) => (pointer = event.pointerType)}
  onclick={() => onselect(none)}
  onkeydown={key}
>
  <div class="all" style:height={`${Math.ceil(total / perRow) * rowHeight}px`}>
    {#each shown as { index, entry } (index)}
      {const isChosen = $derived(selection.chosen.has(index))}
      <!-- The list keeps the focus: a row is gone when it scrolls away. -->
      <!-- svelte-ignore a11y_interactive_supports_focus, a11y_click_events_have_key_events -->
      <div
        id={`${id}-${index}`}
        class={["item columns", { chosen: isChosen, cursor: index === selection.cursor, closed: entry && !entry.openable }]}
        role="option"
        aria-selected={isChosen}
        aria-setsize={total}
        aria-posinset={index + 1}
        style:top={`${Math.floor(index / perRow) * rowHeight}px`}
        style:left={view === "grid" ? `${((index % perRow) * 100) / perRow}%` : undefined}
        style:width={`${100 / perRow}%`}
        style:height={`${rowHeight}px`}
        onclick={(event) => press(event, index, entry)}
        ondblclick={() => entry && onopen(entry)}
      >
        {#if entry}
          {@render details(entry)}
        {:else}
          <span class="name"><i class="icon"></i><i class="text"></i></span>
        {/if}
      </div>
    {/each}
  </div>
</div>

{#snippet heading(by: Sort, label: string)}
  <button
    type="button"
    class={by}
    aria-label={by === sort ? `${label}, sorted ${descending ? "down" : "up"}` : `Sort by ${label.toLowerCase()}`}
    onclick={() => onsort(by)}
  >
    {label}
    {#if by === sort}
      {#if descending}<ArrowDown aria-hidden="true" />{:else}<ArrowUp aria-hidden="true" />{/if}
    {/if}
  </button>
{/snippet}

{#snippet details(entry: Entry)}
  {const kind = $derived(kindOf(entry))}
  <span class="name" title={view === "grid" ? entry.name : undefined}><EntryIcon type={kind.type} /><span>{entry.name}</span></span>
  {#if view === "list"}
    <span class="size">{entry.kind === "file" ? formatSize(entry.size) : ""}</span>
    <span class="modified">{entry.modified ? formatDate(entry.modified) : ""}</span>
    <span class="kind">{kind.label}</span>
  {/if}
{/snippet}

<style>
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 80px 172px 72px;
    align-items: center;
    column-gap: var(--space-4);
    padding-inline: var(--space-2);
  }
  .size {
    justify-self: end;
  }
  .headings {
    flex: none;
    height: 32px;
    padding-inline: 14px;
    overflow: hidden;
    border-bottom: 1px solid var(--line-faint);
    scrollbar-gutter: stable;
  }
  .headings button {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: var(--space-1);
    height: 100%;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    box-shadow: none;
    color: var(--muted);
    font: inherit;
    font-size: var(--text-xs);
    font-weight: 500;
  }
  .headings button.size {
    flex-direction: row-reverse;
  }
  .headings button:hover {
    color: var(--ink);
  }
  .headings :global(svg) {
    width: 12px;
    height: 12px;
  }
  .items {
    flex: 1;
    min-height: 0;
    padding: 6px;
    overflow-y: auto;
    outline: none;
    scrollbar-color: var(--line) transparent;
    scrollbar-gutter: stable;
    scrollbar-width: thin;
    user-select: none;
    -webkit-user-select: none;
  }
  .all {
    position: relative;
  }
  .item {
    position: absolute;
    border-radius: var(--radius-row);
    color: var(--muted);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
    outline: none;
    white-space: nowrap;
  }
  .item:hover {
    background: color-mix(in oklab, var(--ink) 4%, transparent);
  }
  .item.chosen {
    background: color-mix(in oklab, var(--ink) 9%, transparent);
  }
  .active .item.chosen {
    background: color-mix(in oklab, var(--accent) 16%, transparent);
  }
  .items:focus-visible .cursor {
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .name {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    color: var(--ink);
  }
  .name > span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .closed .name {
    color: var(--muted);
  }
  .grid .item {
    display: block;
    padding: var(--space-2);
  }
  .grid .name {
    --icon-size: 48px;
    --icon-stroke: 0.9;

    flex-direction: column;
    gap: var(--space-1);
  }
  .grid .name > span:last-child {
    display: -webkit-box;
    max-width: 100%;
    overflow: hidden;
    -webkit-box-orient: vertical;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    line-height: 17px;
    overflow-wrap: anywhere;
    text-align: center;
    white-space: normal;
  }
  /* The skeleton: a row whose entry didn't come yet. It waits a moment, so that fast answers don't flicker. */
  i {
    border-radius: var(--radius-xs);
    background: var(--tint);
    animation: appear 0.2s 0.2s backwards;
  }
  .icon {
    width: var(--icon-size, 18px);
    height: var(--icon-size, 18px);
  }
  .text {
    width: 45%;
    height: 12px;
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  /* Of the window, not of the screen. */
  @container files (max-width: 640px) {
    .columns {
      grid-template-columns: minmax(0, 1fr) 80px 172px;
    }
    .columns > .kind {
      display: none;
    }
  }
  @container files (max-width: 500px) {
    .columns {
      grid-template-columns: minmax(0, 1fr) 80px;
    }
    .columns > .modified {
      display: none;
    }
  }
</style>
