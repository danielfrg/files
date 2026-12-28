<script lang="ts" generics="T extends Entry">
  import { ArrowDown, ArrowUp, ChevronRight } from "@lucide/svelte";
  import { untrack } from "svelte";
  import { kindOf } from "../../lib/format";
  import type { Entry, Sort } from "../../lib/types";
  import type { Column } from "./columns";
  import EntryIcon from "./EntryIcon.svelte";
  import NameField from "./NameField.svelte";
  import { all, choose, none, type Selection } from "./selection";

  type Props = {
    /** Changes when other entries are shown, which start at the top. */
    place: string;
    entries: (T | undefined)[];
    columns: Column<T>[];
    isLoading: boolean;
    view: "list" | "grid" | "columns";
    label?: string;
    /** Whether the keyboard goes here. Of the columns next to each other, only one is it. */
    isMain?: boolean;
    sort?: Sort;
    descending?: boolean;
    selection: Selection;
    active: boolean;
    onselect: (selection: Selection) => void;
    /** Nothing opens without it. */
    onopen?: (entry: T) => void;
    onsort?: (sort: Sort) => void;
    /** These are shown, and have to be loaded. */
    onshow: (first: number, last: number) => void;
    /** Whose name is a text field. */
    naming?: number;
    /** Something new above the entries, whose name is a text field. It has no position: -1. */
    draft?: T;
    /** Drawn lighter: it is about to go somewhere else. */
    isFaded?: (entry: T) => boolean;
    /** Nothing can be dragged without it. */
    ondrag?: (event: DragEvent, indexes: number[]) => void;
    /** Whether what is dragged can go to this entry, or to where all of them are. */
    ondragto?: (event: DragEvent, entry?: T) => boolean;
    ondropto?: (event: DragEvent, entry?: T) => void;
    onname?: (name: string) => Promise<string | undefined>;
    oncancelname?: () => void;
  };

  let {
    place,
    entries,
    columns,
    isLoading,
    view,
    label = "Contents",
    isMain = true,
    sort,
    descending = false,
    selection,
    active,
    onselect,
    onopen,
    onsort,
    onshow,
    naming = -1,
    draft,
    isFaded,
    ondrag,
    ondragto,
    ondropto,
    onname,
    oncancelname,
  }: Props = $props();

  const id = $props.id();
  const hasFrom = $derived(columns.some((column) => column.id === "from"));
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
  /** Where the pointer went down last. Undefined next to the entries. */
  let pressed: number | undefined;

  /** Where what is dragged would go: a folder in here, or -1 for next to them. */
  let dropAt = $state<number>();

  export function pressedAt(): number | undefined {
    return pressed;
  }

  const rowHeight = $derived(view === "grid" ? 112 : isTouch ? 44 : 32);
  const perRow = $derived(view === "grid" ? Math.max(1, Math.floor((width - 2 * PADDING) / CELL_WIDTH)) : 1);
  /** How many places the entries are moved down. A place is where something is drawn, and not the position of an entry. */
  const shift = $derived(draft ? 1 : 0);
  // While nothing is known, as many as fit.
  const total = $derived(isLoading ? Math.ceil(height / rowHeight) * perRow : entries.length + shift);
  const first = $derived(Math.max(0, Math.floor(scrolled / rowHeight) - SPARE) * perRow);
  const last = $derived(Math.min(total, (Math.ceil((scrolled + height) / rowHeight) + SPARE) * perRow) - 1);
  const shown = $derived(
    Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => {
      const index = first + i - shift;
      return { index, entry: index < 0 ? draft : entries[index] };
    }),
  );

  $effect(() => {
    void place;
    list.scrollTop = 0;
  });
  $effect(() => {
    void entries;
    if (last >= first) onshow(Math.max(0, first - shift), last - shift);
  });
  // Also when it was chosen by something else, like the folder one came from.
  $effect(() => {
    const cursor = naming >= 0 ? naming : selection.cursor;
    if (cursor >= 0) untrack(() => reveal(cursor));
  });
  $effect(() => {
    if (draft) list.scrollTop = 0;
  });

  function reveal(index: number) {
    const top = Math.floor((index + shift) / perRow) * rowHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + rowHeight + 2 * PADDING > list.scrollTop + height) list.scrollTop = top + rowHeight + 2 * PADDING - height;
  }

  function indexOf(event: Event): number | undefined {
    const item = (event.target as Element).closest<HTMLElement>("[data-index]");
    const index = Number(item?.dataset.index ?? -1);
    return index < 0 ? undefined : index;
  }

  /** On what was under the pointer when it went down: the rows can move before it is let go. */
  function press(event: MouseEvent) {
    const index = event.detail === 0 ? indexOf(event) : pressed;
    if (index === undefined) return onselect(none);
    const entry = entries[index];
    if (pointer === "touch" && entry?.kind === "folder" && onopen) return onopen(entry);
    onselect(choose(selection, index, { range: event.shiftKey, toggle: event.metaKey || event.ctrlKey }));
  }

  /** Only folders take something. On anything else it goes next to it. */
  function folderAt(event: Event): number {
    const index = indexOf(event);
    return index !== undefined && entries[index]?.kind === "folder" ? index : -1;
  }

  function drag(event: DragEvent) {
    const index = indexOf(event);
    if (index === undefined || !ondrag) return;
    const isChosen = selection.chosen.has(index);
    // Choosing would close the columns after this one, and they can be where it goes.
    if (!isChosen && view !== "columns") onselect(choose(none, index));
    ondrag(event, isChosen ? [...selection.chosen] : [index]);
  }

  function dragTo(event: DragEvent) {
    const index = folderAt(event);
    dropAt = ondragto?.(event, entries[index]) ? index : undefined;
  }

  function dropOn(event: DragEvent) {
    dropAt = undefined;
    ondropto?.(event, entries[folderAt(event)]);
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
      if (entry) onopen?.(entry);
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
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class={["headings columns", { "with-from": hasFrom }]} onpointerdown={() => (pressed = undefined)}>
    {@render heading("name", "Name", onsort && "name")}
    {#each columns as { id, label, sort } (id)}
      {@render heading(id, label, sort)}
    {/each}
  </div>
{/if}
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div
  bind:this={list}
  bind:clientWidth={width}
  bind:clientHeight={height}
  class={["items", view === "columns" ? "names" : view, { active, "with-from": hasFrom, target: dropAt === -1 }]}
  role="listbox"
  aria-label={label}
  aria-multiselectable="true"
  aria-busy={isLoading}
  aria-activedescendant={selection.cursor >= 0 ? `${id}-${selection.cursor}` : undefined}
  tabindex={isMain ? 0 : -1}
  data-window-focus={isMain ? "" : undefined}
  onscroll={() => (scrolled = list.scrollTop)}
  onpointerdown={(event) => {
    pointer = event.pointerType;
    pressed = indexOf(event);
  }}
  onclick={press}
  ondragstart={drag}
  ondragover={dragTo}
  ondragleave={(event) => {
    if (!list.contains(event.relatedTarget as Node | null)) dropAt = undefined;
  }}
  ondrop={dropOn}
  onkeydown={key}
>
  <div class="all" style:height={`${Math.ceil(total / perRow) * rowHeight}px`}>
    {#each shown as { index, entry } (index)}
      {const isChosen = $derived(selection.chosen.has(index))}
      <!-- The list keeps the focus: a row is gone when it scrolls away. -->
      <!-- svelte-ignore a11y_interactive_supports_focus, a11y_click_events_have_key_events -->
      <div
        id={`${id}-${index}`}
        class={["item columns", { chosen: isChosen, cursor: index === selection.cursor, closed: entry && !entry.openable, faded: entry && isFaded?.(entry), target: dropAt === index && index >= 0 }]}
        draggable={ondrag && !isTouch && entry && index >= 0 && index !== naming ? "true" : undefined}
        data-index={index}
        role="option"
        aria-selected={isChosen}
        aria-setsize={total}
        aria-posinset={index + shift + 1}
        style:top={`${Math.floor((index + shift) / perRow) * rowHeight}px`}
        style:left={view === "grid" ? `${(((index + shift) % perRow) * 100) / perRow}%` : undefined}
        style:width={`${100 / perRow}%`}
        style:height={`${rowHeight}px`}
        ondblclick={() => entry && index >= 0 && index !== naming && onopen?.(entry)}
      >
        {#if entry}
          {@render details(entry, index)}
        {:else}
          <span class="name"><i class="icon"></i><i class="text"></i></span>
        {/if}
      </div>
    {/each}
  </div>
</div>

{#snippet heading(id: string, label: string, by?: Sort)}
  {#if by}
  <button
    type="button"
    class={id}
    aria-label={by === sort ? `${label}, sorted ${descending ? "down" : "up"}` : `Sort by ${label.toLowerCase()}`}
    onclick={() => onsort?.(by)}
  >
    {label}
    {#if by === sort}
      {#if descending}<ArrowDown aria-hidden="true" />{:else}<ArrowUp aria-hidden="true" />{/if}
    {/if}
  </button>
  {:else}
    <span class={id}>{label}</span>
  {/if}
{/snippet}

{#snippet details(entry: T, index: number)}
  {const kind = $derived(kindOf(entry))}
  <span class="name" title={view === "grid" ? entry.name : undefined}><EntryIcon type={kind.type} />{#if (index < 0 || index === naming) && onname && oncancelname}
      <NameField name={entry.name} label={entry.name ? `New name for ${entry.name}` : "Name of the new folder"} onsave={onname} oncancel={oncancelname} />
    {:else}<span>{entry.name}</span>{/if}</span>
  {#if view === "columns" && entry.kind === "folder" && index >= 0}<ChevronRight class="leads" aria-hidden="true" />{/if}
  {#if view === "list"}
    {#each columns as { id, text } (id)}
      <span class={id}>{text(entry)}</span>
    {/each}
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
  .with-from.columns,
  .with-from .columns {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 172px;
  }
  .size {
    justify-self: end;
  }
  .from {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .headings {
    flex: none;
    height: 32px;
    padding-inline: 14px;
    overflow: hidden;
    border-bottom: 1px solid var(--line-faint);
    scrollbar-gutter: stable;
  }
  .headings > span {
    color: var(--muted);
    font-size: var(--text-xs);
    font-weight: 500;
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
  .item:has(:global(.field)) {
    z-index: 1;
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
  .faded {
    opacity: 0.5;
  }
  .items.target,
  .item.target {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .items:focus-visible .cursor:not(.target) {
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .name {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    color: var(--ink);
  }
  .name > span:last-child:not(:global(.field)) {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .closed .name {
    color: var(--muted);
  }
  .names .item {
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: var(--space-2);
  }
  .names :global(.leads) {
    width: 14px;
    height: 14px;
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
  .grid .name > span:last-child:not(:global(.field)) {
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
    .with-from.columns,
    .with-from .columns {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }
  }
</style>
