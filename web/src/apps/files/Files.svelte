<script lang="ts">
  import { ArrowLeft, ArrowRight, ArrowUp, ClipboardPaste, Columns3, Copy, Download, Ellipsis, FolderOpen, FolderPlus, LayoutGrid, List, Monitor, MonitorX, Pencil, RefreshCw, Scissors, Trash2, Upload } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ui-sdk/svelte/menu";
  import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/svelte/segmented-control";
  import { onDestroy, tick, untrack } from "svelte";
  import type { AppProps } from "../../desktop/apps";
  import { clipboard } from "../../desktop/clipboard.svelte";
  import { desktop } from "../../desktop/desktop.svelte";
  import { dragOver, drop, startDrag } from "../../desktop/dragging";
  import { download } from "../../desktop/download";
  import { chosen as picked } from "../../desktop/dropped";
  import { failed, trashed } from "../../desktop/notices";
  import { transfers } from "../../desktop/transfers.svelte";
  import { uploads } from "../../desktop/uploads.svelte";
  import { createFolder, listFolder, moveToTrash, rename } from "../../lib/api";
  import { announce, type Change, listen } from "../../lib/changes";
  import { formatCount, formatSize } from "../../lib/format";
  import type { Entry, Sort } from "../../lib/types";
  import { viewOf } from "../viewer/view";
  import { fileColumns } from "./columns";
  import Details from "./Details.svelte";
  import { Folder } from "./folder.svelte";
  import { asView, back, current, forward, type History, isIn, isName, join, nameOf, nextOn, parent, replace, trail, visit } from "./history";
  import Items from "./Items.svelte";
  import MenuArea from "./MenuArea.svelte";
  import PathBar from "./PathBar.svelte";
  import Places from "./Places.svelte";
  import { choose, clear, follow, forMenu, none, type Selection } from "./selection";
  import { clipboardKey, COPY_KEY, CUT_KEY, isFromPointer, isTrashKey, PASTE_KEY, RENAME_KEY, TRASH_KEY } from "./menu";

  let { data, active, update, setTitle, openWindow }: AppProps = $props();

  const view = $derived(asView(data));
  const path = $derived(current(view.history));
  const sort = $derived(view.sort);
  const descending = $derived(view.descending);
  /** The one that is open. The columns next to it only show the way. */
  let folder = $state.raw(new Folder());
  let columns = $state.raw<{ path: string; folder: Folder }[]>([]);
  /** All that are shown, by path. */
  const folders = new Map<string, Folder>();
  /** How those in `folders` are sorted. */
  let sorted = "";
  let selection = $state.raw(none);
  const lists = $state<Record<string, Items<Entry> | undefined>>({});
  /** What gets a name: a new folder, or the entry that has this name now. */
  let naming = $state.raw<{ isNew: boolean; name: string }>();
  const draft: Entry = { name: "", kind: "folder", size: 0, modified: 0, openable: true };
  const namingAt = $derived(naming && !naming.isNew ? folder.entries.findIndex((entry) => entry?.name === naming?.name) : -1);
  const chosen = $derived([...selection.chosen].map((index) => folder.entries[index]));
  const only = $derived(chosen.length === 1 ? chosen[0] : undefined);
  /** What has no column to show what is in it. */
  const detailed = $derived(view.view === "columns" && !(only?.kind === "folder" && only.openable) ? only : undefined);
  /** Something is dragged over the empty folder. */
  let emptyTarget = $state<string>();
  /** The folder that was open before. */
  let last = "";
  /** What to choose when the entries are there. */
  let wanted = "";
  /** What to choose at once in the folder that is opened next. */
  let arriving: Selection | undefined;
  /** Whether to choose the first entry there. */
  let wantsFirst = false;
  /** The entries that `selection` is about. */
  let known: (Entry | undefined)[] = [];

  /** The folder at `at`, which is loaded when it isn't shown yet. */
  function folderAt(at: string): Folder {
    const shown = folders.get(at);
    if (shown) return shown;
    const next = new Folder();
    next.open(at, sort, descending);
    folders.set(at, next);
    return next;
  }

  function closeFolders(stays: string[] = []) {
    for (const [at, one] of folders) {
      if (stays.includes(at)) continue;
      one.close();
      folders.delete(at);
    }
  }

  $effect(() => {
    void [path, sort, descending];
    untrack(() => {
      const by = `${sort} ${descending}`;
      if (sorted !== by) closeFolders();
      sorted = by;
      folder = folderAt(path);
      known = folder.entries;
      naming = undefined;
      wanted = arriving ? "" : last ? nextOn(path, last) : (view.wanted ?? "");
      selection = arriving ?? none;
      arriving = undefined;
      last = path;
      setTitle(nameOf(path));
    });
  });
  // After the one above, so that what is chosen is in the folder that is open.
  $effect(() => {
    void [sort, descending];
    const inside = only?.kind === "folder" && only.openable ? only.name : undefined;
    const shown = view.view === "columns" ? trail(path, inside) : [path];
    untrack(() => {
      closeFolders(shown);
      if (shown.join("\n") === columns.map((column) => column.path).join("\n") && columns.every((column) => folders.get(column.path) === column.folder)) return;
      columns = shown.map((at) => ({ path: at, folder: folderAt(at) }));
    });
  });
  $effect(() => {
    const { entries, status } = folder;
    untrack(() => {
      // Going up chooses the folder one comes from, and what was just made or got a new name stays chosen.
      const index = wanted && status === "ready" ? entries.findIndex((entry) => entry?.name === wanted) : -1;
      const isFirst = wantsFirst && status === "ready" && entries.length > 0;
      if (status !== "loading") [wanted, wantsFirst] = ["", false];
      selection = index >= 0 || isFirst ? choose(none, Math.max(0, index)) : follow(selection, known, entries);
      known = entries;
    });
  });
  $effect(() => listen(change));
  onDestroy(() => closeFolders());

  let root: HTMLElement;
  let panes: HTMLElement | undefined;
  let picker: HTMLInputElement;

  // The end is what one looks at.
  $effect(() => {
    void [columns, detailed?.name];
    // What is new has to be drawn first.
    void tick().then(() => panes?.scrollTo({ left: panes.scrollWidth }));
  });

  /** What had the keyboard can be gone, like the list when a folder is empty. Then the contents get it. */
  async function keepKeyboard() {
    await tick();
    // It moves on with the open column.
    const isBehind = document.activeElement?.closest("[data-pane]") && panes?.contains(document.activeElement) && !document.activeElement.closest("[data-window-focus], input");
    if (!active || (document.activeElement !== document.body && !isBehind)) return;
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
    update({ ...view, history, wanted: undefined });
  }

  function open(entry: Entry, at = path) {
    if (!entry.openable) return;
    const inside = join(at, entry.name);
    if (entry.kind === "folder") go(visit(view.history, inside));
    else if (entry.kind === "file" && viewOf(entry.name)) openWindow("viewer", inside);
    else if (entry.kind === "file") void download([inside]);
  }

  /** Goes to another column, where `next` is chosen, or else what leads to the column from before. */
  function enter(at: string, next?: Selection) {
    if (at === path) return;
    arriving = next;
    go(visit(view.history, at));
  }

  function sortBy(by: Sort) {
    // The newest and the largest are what one looks for.
    const isDown = by === sort ? !descending : by === "size" || by === "modified";
    update({ ...view, sort: by, descending: isDown });
  }

  function refresh() {
    for (const one of folders.values()) one.refresh();
  }

  /** Something changed, in this window or in another one. */
  function change(what: Change) {
    const history = what.moved ? replace(view.history, what.moved.from, what.moved.to) : view.history;
    if (history !== view.history) {
      // This folder has a new name, and is still the same one.
      if (current(history) !== path) last = "";
      update({ ...view, history });
    }
    for (const [at, one] of folders) {
      if (what.folders.includes(at) || what.paths?.some((gone) => isIn(at, gone))) one.refresh();
    }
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
    const from = folder;
    const taking = from.take([...selection.chosen]);
    selection = clear(selection);
    try {
      const outcome = await moveToTrash((await taking).map((entry) => join(place, entry.name)));
      announce({ folders: [place], paths: outcome.done.map((one) => one.path), trash: true });
      trashed(outcome);
    } catch (error) {
      failed("Nothing moved to the trash", error);
      from.refresh();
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

  async function downloadChosen() {
    const place = path;
    try {
      const entries = await folder.take([...selection.chosen]);
      await download(entries.map((entry) => join(place, entry.name)));
    } catch (error) {
      failed("Nothing downloaded", error);
    }
  }

  /** Where the files go that are chosen now. */
  let uploadTo = "";

  function askFiles() {
    uploadTo = path;
    picker.click();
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

  /** What wasn't loaded yet is asked for in the meantime. */
  function drag(event: DragEvent, place: string, from: Folder, indexes: number[]) {
    const paths = (entries: Entry[]) => entries.map((entry) => join(place, entry.name));
    const known = indexes.flatMap((index) => from.entries[index] ?? []);
    const label = indexes.length === 1 ? (known[0]?.name ?? "") : formatCount(indexes.length);
    startDrag(event, { folder: place, paths: paths(known) }, from.take(indexes).then(paths), label);
  }

  function act(value: string) {
    if (value === "open" && only) open(only);
    else if (value === "to-desktop" && only) desktop.add(join(path, only.name));
    else if (value === "off-desktop" && only) desktop.remove(join(path, only.name));
    else if (value === "download") void downloadChosen();
    else if (value === "upload") askFiles();
    else if (value === "rename") startRename();
    else if (value === "cut") void hold(true);
    else if (value === "copy") void hold(false);
    else if (value === "paste") void paste();
    else if (value === "trash") void trash();
    else if (value === "new-folder") startFolder();
  }

  /** The menu is for what is under the pointer. From the keyboard, for what is chosen. */
  function aim(event: Event | undefined) {
    if (!isFromPointer(event)) return;
    const target = event?.target as Element;
    if (target.closest("[data-details]")) return;
    const at = target.closest<HTMLElement>("[data-pane]")?.dataset.pane ?? path;
    const index = target.closest("[role=listbox]") ? lists[at]?.pressedAt() : undefined;
    if (at === path) selection = forMenu(selection, index);
    else enter(at, forMenu(none, index));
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
    const isPlain = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
    if (view.view === "columns" && isPlain && (event.key === "ArrowLeft" || event.key === "ArrowRight") && (event.target as Element).closest("[data-window-focus]")) {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "ArrowLeft") return go(visit(view.history, parent(path)));
      if (only?.kind !== "folder" || !only.openable) return;
      wantsFirst = true;
      return open(only);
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
  <MenuItem value="open" disabled={!only?.openable || (only.kind !== "folder" && !viewOf(only.name))}><FolderOpen aria-hidden="true" />Open</MenuItem>
  <MenuItem value="download"><Download aria-hidden="true" />Download</MenuItem>
  {#if only?.kind === "folder" && desktop.has(join(path, only.name))}
    <MenuItem value="off-desktop"><MonitorX aria-hidden="true" />Remove from desktop</MenuItem>
  {:else if only?.kind === "folder" && only.openable}
    <MenuItem value="to-desktop"><Monitor aria-hidden="true" />Add to desktop</MenuItem>
  {/if}
  <MenuItem value="rename" shortcut={RENAME_KEY} disabled={!only}><Pencil aria-hidden="true" />Rename</MenuItem>
  <MenuItem value="cut" shortcut={CUT_KEY}><Scissors aria-hidden="true" />Cut</MenuItem>
  <MenuItem value="copy" shortcut={COPY_KEY}><Copy aria-hidden="true" />Copy</MenuItem>
  <MenuItem value="trash" shortcut={TRASH_KEY}><Trash2 aria-hidden="true" />Move to trash</MenuItem>
{/snippet}
{#snippet forFolder()}
  <MenuItem value="new-folder" disabled={folder.status !== "ready"}><FolderPlus aria-hidden="true" />New folder</MenuItem>
  <MenuItem value="upload" disabled={folder.status !== "ready"}><Upload aria-hidden="true" />Upload</MenuItem>
  <MenuItem value="paste" shortcut={PASTE_KEY} disabled={!clipboard.held || folder.status !== "ready"}><ClipboardPaste aria-hidden="true" />Paste</MenuItem>
{/snippet}

{#snippet pane(at: string, shown: Folder)}
  {const isMain = $derived(at === path)}
  {const onWay = $derived(shown.entries.findIndex((entry) => entry?.name === nextOn(at, path)))}
  {#if shown.problem && shown.status === "failed"}
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="message" tabindex="-1" data-window-focus={isMain ? "" : undefined} onclick={() => enter(at)}>
      {#if shown.problem.code === "not_allowed"}
        <p>You can't open this folder</p>
      {:else if shown.problem.code === "not_found" && at !== "/"}
        <p>This folder isn't there any more</p>
        {#if isMain}<Button onclick={leave}>Open the folder above</Button>{/if}
      {:else}
        <p>{shown.problem.message}</p>
        <Button onclick={refresh}>Try again</Button>
      {/if}
    </div>
  {:else if shown.status === "ready" && shown.entries.length === 0 && !(isMain && naming?.isNew)}
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div
      class={["message", { target: emptyTarget === at }]}
      tabindex="-1"
      data-window-focus={isMain ? "" : undefined}
      onclick={() => enter(at)}
      ondragover={(event) => (emptyTarget = dragOver(event, at) ? at : undefined)}
      ondragleave={() => (emptyTarget = undefined)}
      ondrop={(event) => {
        emptyTarget = undefined;
        void drop(event, at);
      }}
    >
      <p>This folder is empty</p>
    </div>
  {:else}
    <Items
      bind:this={lists[at]}
      place={`${sort} ${descending} ${at}`}
      entries={shown.entries}
      draft={isMain && naming?.isNew ? draft : undefined}
      columns={fileColumns}
      isLoading={shown.status === "loading"}
      view={view.view}
      label={view.view === "columns" ? nameOf(at) : undefined}
      {isMain}
      {sort}
      {descending}
      selection={isMain ? selection : onWay >= 0 ? choose(none, onWay) : none}
      active={active && isMain}
      onselect={(next) => (at === path ? (selection = next) : enter(at, next))}
      onopen={(entry) => open(entry, at)}
      onsort={sortBy}
      isFaded={(entry) => clipboard.hasCut(join(at, entry.name))}
      ondrag={(event, indexes) => drag(event, at, shown, indexes)}
      ondragto={(event, entry) => dragOver(event, entry ? join(at, entry.name) : at)}
      ondropto={(event, entry) => void drop(event, entry ? join(at, entry.name) : at)}
      onshow={(first, last) => shown.need(first, last)}
      naming={isMain ? namingAt : -1}
      onname={saveName}
      oncancelname={stopNaming}
    />
  {/if}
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
  <input
    bind:this={picker}
    type="file"
    multiple
    hidden
    onchange={() => {
      uploads.start(picked(picker.files ?? []), uploadTo);
      // The same file can be chosen again.
      picker.value = "";
    }}
  />
  <div class="tools" data-window-bar>
    <span class="buttons"></span>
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
    <SegmentedControl aria-label="View" value={view.view} onValueChange={(value) => update({ ...view, view: value === "grid" || value === "columns" ? value : "list" })}>
      <SegmentedControlIndicator />
      <SegmentedControlItem value="list" aria-label="List" title="List"><List aria-hidden="true" /></SegmentedControlItem>
      <SegmentedControlItem value="grid" aria-label="Grid" title="Grid"><LayoutGrid aria-hidden="true" /></SegmentedControlItem>
      <SegmentedControlItem value="columns" aria-label="Columns" title="Columns"><Columns3 aria-hidden="true" /></SegmentedControlItem>
    </SegmentedControl>
  </div>
  <div class="body">
    <Places {path} onvisit={(to) => go(visit(view.history, to))} ontrash={() => openWindow("trash", null)} />
    <MenuArea oncontextmenu={aim} disabled={folder.status === "failed"}>
      <div bind:this={panes} class={["panes", { narrow: view.view === "columns" }]}>
        {#each columns as column (column.path)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="pane" data-pane={column.path} ondragend={keepKeyboard}>{@render pane(column.path, column.folder)}</div>
        {/each}
        {#if detailed}<Details entry={detailed} />{/if}
      </div>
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
    min-height: 48px;
    padding: 9px var(--space-2) var(--space-2);
    border-bottom: 1px solid var(--line-faint);
  }
  .tools > :global(:is([data-slot="button"], [data-slot="menu-trigger"])) {
    width: var(--size-sm);
    height: var(--size-sm);
    padding: 0;
  }
  .tools > :global(:is([aria-label="Up"], nav, form)) {
    margin-inline-end: 6px;
  }
  /* Where the window has its buttons. */
  .buttons {
    flex: none;
    width: calc(var(--window-buttons) + var(--space-3));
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
  .panes {
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow-x: auto;
    scrollbar-color: var(--line) transparent;
    scrollbar-width: thin;
  }
  .pane {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .narrow > .pane {
    flex: 0 0 240px;
    border-inline-end: 1px solid var(--line-faint);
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
  @container files (max-width: 500px) {
    .tools {
      flex-wrap: wrap;
      row-gap: var(--space-2);
    }
    .tools > :global(:is(nav, form)) {
      flex: 1 1 calc(100% - 160px);
      order: 1;
    }
    .tools :global([data-slot="segmented-control"]) {
      order: 2;
    }
    .tools > :global([aria-label="Refresh"]) {
      margin-inline-start: auto;
    }
  }
  @media (pointer: coarse) {
    .tools {
      padding-top: 4px;
    }
    .tools > :global(:is([data-slot="button"], [data-slot="menu-trigger"])) {
      width: var(--size-lg);
      height: var(--size-lg);
    }
  }
</style>
