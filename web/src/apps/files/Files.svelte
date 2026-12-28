<script lang="ts">
  import { ArrowLeft, ArrowRight, ArrowUp, ClipboardPaste, Copy, Ellipsis, FolderOpen, FolderPlus, LayoutGrid, List, Pencil, RefreshCw, Scissors, Trash2 } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ui-sdk/svelte/menu";
  import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/svelte/segmented-control";
  import { onDestroy, tick, untrack } from "svelte";
  import type { AppProps } from "../../desktop/apps";
  import { clipboard } from "../../desktop/clipboard.svelte";
  import { dragOver, drop, startDrag } from "../../desktop/dragging";
  import { failed, trashed } from "../../desktop/notices";
  import { transfers } from "../../desktop/transfers.svelte";
  import { createFolder, listFolder, moveToTrash, rename } from "../../lib/api";
  import { announce, type Change, listen } from "../../lib/changes";
  import { formatCount, formatSize } from "../../lib/format";
  import type { Entry, Sort } from "../../lib/types";
  import { fileColumns } from "./columns";
  import { Folder } from "./folder.svelte";
  import FolderTree from "./FolderTree.svelte";
  import { asView, back, current, forward, type History, isIn, isName, join, nameOf, parent, replace, visit } from "./history";
  import Items from "./Items.svelte";
  import MenuArea from "./MenuArea.svelte";
  import PathBar from "./PathBar.svelte";
  import { choose, clear, follow, forMenu, none } from "./selection";
  import { clipboardKey, COPY_KEY, CUT_KEY, isFromPointer, isTrashKey, PASTE_KEY, RENAME_KEY, TRASH_KEY } from "./menu";

  let { data, active, update, setTitle }: AppProps = $props();

  const view = $derived(asView(data));
  const path = $derived(current(view.history));
  const sort = $derived(view.sort);
  const descending = $derived(view.descending);
  const folder = new Folder();
  let selection = $state.raw(none);
  let tree = $state<FolderTree>();
  let items = $state<Items<Entry>>();
  /** What gets a name: a new folder, or the entry that has this name now. */
  let naming = $state.raw<{ isNew: boolean; name: string }>();
  const draft: Entry = { name: "", kind: "folder", size: 0, modified: 0, openable: true };
  const namingAt = $derived(naming && !naming.isNew ? folder.entries.findIndex((entry) => entry?.name === naming?.name) : -1);
  const chosen = $derived([...selection.chosen].map((index) => folder.entries[index]));
  const only = $derived(chosen.length === 1 ? chosen[0] : undefined);
  /** Something is dragged over the empty folder. */
  let isDropTarget = $state(false);
  /** The folder that was open before. */
  let last = "";
  /** What to choose when the entries are there. */
  let wanted = "";

  $effect(() => {
    folder.open(path, sort, descending);
    untrack(() => {
      selection = none;
      naming = undefined;
      wanted = last !== path && parent(last) === path ? nameOf(last) : "";
      last = path;
      setTitle(nameOf(path));
    });
  });
  /** The entries that `selection` is about. */
  let known = folder.entries;
  $effect(() => {
    const { entries, status } = folder;
    untrack(() => {
      // Going up chooses the folder one comes from, and what was just made or got a new name stays chosen.
      const index = wanted && status === "ready" ? entries.findIndex((entry) => entry?.name === wanted) : -1;
      if (status === "ready") wanted = "";
      selection = index >= 0 ? choose(none, index) : follow(selection, known, entries);
      known = entries;
    });
  });
  $effect(() => listen(change));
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
    folder.refresh();
    tree?.refresh();
  }

  /** Something changed, in this window or in another one. */
  function change(what: Change) {
    const history = what.moved ? replace(view.history, what.moved.from, what.moved.to) : view.history;
    if (history !== view.history) {
      // This folder has a new name, and is still the same one.
      if (current(history) !== path) last = "";
      update({ ...view, history });
    }
    if (what.folders.includes(path) || what.paths?.some((one) => isIn(path, one))) folder.refresh();
    tree?.change(what);
  }

  function startFolder() {
    if (folder.status !== "ready") return;
    selection = none;
    naming = { isNew: true, name: "" };
  }

  function startRename() {
    if (only) naming = { isNew: false, name: only.name };
  }

  async function saveName(name: string): Promise<string | undefined> {
    const asked = naming;
    const place = path;
    const before = selection;
    if (!asked) return undefined;
    if (!isName(name)) return "This name can't be used";
    try {
      const from = join(place, asked.name);
      const to = asked.isNew ? await createFolder(join(place, name)) : await rename(from, name);
      if (naming === asked) stopNaming();
      if (path === place && !asked.isNew) {
        // What is chosen stays so under its new name.
        known = known.map((entry) => (entry?.name === asked.name ? { ...entry, name: nameOf(to) } : entry));
      } else if (path === place && selection === before) wanted = nameOf(to);
      announce({ folders: [place], moved: asked.isNew ? undefined : { from, to } });
      return undefined;
    } catch (error) {
      if (naming !== asked) failed(`${name} not saved`, error);
      return error instanceof Error ? error.message : String(error);
    }
  }

  function stopNaming() {
    naming = undefined;
    void keepKeyboard();
  }

  async function trash() {
    if (selection.chosen.size === 0) return;
    const place = path;
    const taking = folder.take([...selection.chosen]);
    selection = clear(selection);
    try {
      const outcome = await moveToTrash((await taking).map((entry) => join(place, entry.name)));
      announce({ folders: [place], paths: outcome.done.map((one) => one.path), trash: true });
      trashed(outcome);
    } catch (error) {
      failed("Nothing moved to the trash", error);
      folder.refresh();
    }
  }

  async function hold(isCut: boolean) {
    if (selection.chosen.size === 0) return;
    const place = path;
    try {
      const entries = await folder.take([...selection.chosen]);
      clipboard.held = { isCut, folder: place, paths: entries.map((entry) => join(place, entry.name)) };
    } catch (error) {
      failed(isCut ? "Nothing cut" : "Nothing copied", error);
    }
  }

  async function paste() {
    const { held } = clipboard;
    if (!held || folder.status !== "ready") return;
    // What was cut can be pasted once.
    if (held.isCut) clipboard.held = undefined;
    if (held.isCut && held.folder === path) return;
    try {
      await transfers.start(held.isCut ? "move" : "copy", held.paths, path);
    } catch (error) {
      failed("Nothing pasted", error);
      if (held.isCut) clipboard.held ??= held;
    }
  }

  /** All that is chosen. What wasn't loaded yet is asked for in the meantime. */
  function drag(event: DragEvent) {
    const place = path;
    const paths = (entries: Entry[]) => entries.map((entry) => join(place, entry.name));
    const known = [...selection.chosen].flatMap((index) => folder.entries[index] ?? []);
    const label = selection.chosen.size === 1 ? (known[0]?.name ?? "") : formatCount(selection.chosen.size);
    startDrag(event, { folder: place, paths: paths(known) }, folder.take([...selection.chosen]).then(paths), label);
  }

  function act(value: string) {
    if (value === "open" && only) open(only);
    else if (value === "rename") startRename();
    else if (value === "cut") void hold(true);
    else if (value === "copy") void hold(false);
    else if (value === "paste") void paste();
    else if (value === "trash") void trash();
    else if (value === "new-folder") startFolder();
    else if (value === "refresh") refresh();
  }

  /** The menu is for what is under the pointer. From the keyboard, for what is chosen. */
  function aim(event: Event | undefined) {
    if (isFromPointer(event) && items) selection = forMenu(selection, items.pressedAt());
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
    if ((event.target as Element).closest("input, [role=menu]")) return;
    const held = clipboardKey(event);
    if (held) {
      const isInContents = (event.target as Element).closest("[data-window-focus]");
      if (!isInContents) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (held === "v") void paste();
      else void hold(held === "x");
      return;
    }
    if (isTrashKey(event) || event.key === "F2") {
      if (!(event.target as Element).closest("[role=listbox]")) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "F2") startRename();
      else if (!event.repeat) void trash();
      return;
    }
    const isUp = (event.key === "Backspace" && !event.metaKey) || (event.key === "ArrowUp" && (event.altKey || event.metaKey));
    if (isUp) go(visit(view.history, parent(path)));
    else if (event.altKey && event.key === "ArrowLeft") go(back(view.history));
    else if (event.altKey && event.key === "ArrowRight") go(forward(view.history));
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
</script>

{#snippet forChosen()}
  <MenuItem value="open" disabled={!only?.openable || only.kind !== "folder"}><FolderOpen aria-hidden="true" />Open</MenuItem>
  <MenuItem value="rename" shortcut={RENAME_KEY} disabled={!only}><Pencil aria-hidden="true" />Rename</MenuItem>
  <MenuItem value="cut" shortcut={CUT_KEY}><Scissors aria-hidden="true" />Cut</MenuItem>
  <MenuItem value="copy" shortcut={COPY_KEY}><Copy aria-hidden="true" />Copy</MenuItem>
  <MenuItem value="trash" shortcut={TRASH_KEY}><Trash2 aria-hidden="true" />Move to trash</MenuItem>
{/snippet}
{#snippet forFolder()}
  <MenuItem value="new-folder" disabled={folder.status !== "ready"}><FolderPlus aria-hidden="true" />New folder</MenuItem>
  <MenuItem value="paste" shortcut={PASTE_KEY} disabled={!clipboard.held || folder.status !== "ready"}><ClipboardPaste aria-hidden="true" />Paste</MenuItem>
  <MenuItem value="refresh"><RefreshCw aria-hidden="true" />Refresh</MenuItem>
{/snippet}

<Menu
  onAction={act}
  onOpenChange={(isOpen, { event }) => {
    if (isOpen && !(event?.target as Element | null)?.closest?.("[data-slot=menu-trigger]")) aim(event);
  }}
  onOpenChangeComplete={(isOpen) => {
    if (!isOpen) void keepKeyboard();
  }}
>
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
    <MenuTrigger data-variant="ghost" aria-label="Actions" title="Actions" payload="all"><Ellipsis aria-hidden="true" /></MenuTrigger>
    <SegmentedControl aria-label="View" value={view.view} onValueChange={(value) => update({ ...view, view: value === "grid" ? "grid" : "list" })}>
      <SegmentedControlIndicator />
      <SegmentedControlItem value="list" aria-label="List" title="List"><List aria-hidden="true" /></SegmentedControlItem>
      <SegmentedControlItem value="grid" aria-label="Grid" title="Grid"><LayoutGrid aria-hidden="true" /></SegmentedControlItem>
    </SegmentedControl>
  </div>
  <div class="body">
    <div class="tree"><FolderTree bind:this={tree} {path} onvisit={(to) => go(visit(view.history, to))} ondragto={dragOver} ondropto={drop} /></div>
    <MenuArea oncontextmenu={aim} disabled={folder.status === "failed"}>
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
      {:else if folder.status === "ready" && folder.entries.length === 0 && !naming?.isNew}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class={["message", { target: isDropTarget }]}
          tabindex="-1"
          data-window-focus
          ondragover={(event) => (isDropTarget = dragOver(event, path))}
          ondragleave={() => (isDropTarget = false)}
          ondrop={(event) => {
            isDropTarget = false;
            void drop(event, path);
          }}
        >
          <p>This folder is empty</p>
        </div>
      {:else}
        <Items
          bind:this={items}
          place={`${sort} ${descending} ${path}`}
          entries={folder.entries}
          draft={naming?.isNew ? draft : undefined}
          columns={fileColumns}
          isLoading={folder.status === "loading"}
          view={view.view}
          {sort}
          {descending}
          {selection}
          {active}
          onselect={(next) => (selection = next)}
          onopen={open}
          onsort={sortBy}
          isFaded={(entry) => clipboard.hasCut(join(path, entry.name))}
          ondrag={drag}
          ondragto={(event, entry) => dragOver(event, entry ? join(path, entry.name) : path)}
          ondropto={(event, entry) => void drop(event, entry ? join(path, entry.name) : path)}
          onshow={(first, last) => folder.need(first, last)}
          naming={namingAt}
          onname={saveName}
          oncancelname={stopNaming}
        />
      {/if}
    </MenuArea>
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
<MenuContent finalFocus="none">
  {#snippet children(state)}
    {#if chosen.length > 0}{@render forChosen()}{/if}
    {#if chosen.length > 0 && state.payload === "all"}<MenuSeparator />{/if}
    {#if chosen.length === 0 || state.payload === "all"}{@render forFolder()}{/if}
  {/snippet}
</MenuContent>
</Menu>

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
  .tools > :global(:is([data-slot="button"], [data-slot="menu-trigger"])) {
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
  .message.target {
    box-shadow: inset 0 0 0 2px var(--accent);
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
    .tools > :global(:is([data-slot="button"], [data-slot="menu-trigger"])) {
      width: var(--size-lg);
      height: var(--size-lg);
    }
  }
</style>
