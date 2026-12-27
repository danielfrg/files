<script lang="ts">
  import { RefreshCw, Undo2 } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { Menu, MenuContent, MenuItem } from "@ui-sdk/svelte/menu";
  import { onDestroy, tick, untrack } from "svelte";
  import type { AppProps } from "../../desktop/apps";
  import { failed, putBack } from "../../desktop/notices";
  import { type ListOptions, listTrash } from "../../lib/api";
  import { listen } from "../../lib/changes";
  import { formatCount } from "../../lib/format";
  import { trashColumns, type Trashed } from "../files/columns";
  import { Folder } from "../files/folder.svelte";
  import { parent } from "../files/history";
  import Items from "../files/Items.svelte";
  import { isFromPointer } from "../files/menu";
  import MenuArea from "../files/MenuArea.svelte";
  import { follow, forMenu, none } from "../files/selection";

  let { active, setTitle }: AppProps = $props();

  const trash = new Folder<Trashed>(async (_path: string, options: ListOptions) => {
    const { items, total } = await listTrash(options);
    const entries = items.map(({ id, name, path, kind, size, deleted }) => ({
      id,
      name,
      kind,
      size,
      modified: deleted,
      openable: true,
      from: parent(path),
    }));
    return { entries, total };
  });
  let selection = $state.raw(none);
  let items = $state<Items<Trashed>>();
  let root: HTMLElement;
  let isRestoring = false;

  trash.open("/", "modified", true);
  onDestroy(() => trash.close());
  $effect(() => untrack(() => setTitle("Trash")));
  $effect(() =>
    listen((change) => {
      if (change.trash) trash.refresh();
    }),
  );

  // Names aren't unique in here, so it goes by the id.
  const named = (entries: (Trashed | undefined)[]) => entries.map((entry) => entry && { name: entry.id });
  let known = trash.entries;
  $effect(() => {
    const { entries } = trash;
    untrack(() => {
      selection = follow(selection, named(known), named(entries));
      known = entries;
    });
  });

  async function keepKeyboard() {
    await tick();
    if (!active || document.activeElement !== document.body) return;
    root.querySelector<HTMLElement>("[data-window-focus]")?.focus({ preventScroll: true });
  }

  $effect(() => {
    void [trash.status, trash.entries];
    untrack(() => void keepKeyboard());
  });

  async function restore() {
    if (isRestoring || selection.chosen.size === 0) return;
    isRestoring = true;
    try {
      const taken = await trash.take([...selection.chosen]);
      await putBack(
        taken.map((entry) => entry.id),
        new Map(taken.map((entry) => [entry.id, entry.name])),
      );
    } catch (error) {
      failed("Nothing restored", error);
      trash.refresh();
    } finally {
      isRestoring = false;
    }
  }

  /** The menu is for what is under the pointer. From the keyboard, for what is chosen. */
  function aim(event: Event | undefined) {
    if (isFromPointer(event) && items) selection = forMenu(selection, items.pressedAt());
  }
</script>

<Menu
  onAction={(value) => (value === "restore" ? void restore() : trash.refresh())}
  onOpenChange={(isOpen, { event }) => {
    if (isOpen) aim(event);
  }}
  onOpenChangeComplete={(isOpen) => {
    if (!isOpen) void keepKeyboard();
  }}
>
  <div bind:this={root} class="trash">
    <div class="tools">
      <Button data-variant="ghost" disabled={selection.chosen.size === 0} onclick={restore}><Undo2 aria-hidden="true" />Restore</Button>
      <Button data-variant="ghost" class="refresh" aria-label="Refresh" title="Refresh" onclick={() => trash.refresh()}><RefreshCw aria-hidden="true" /></Button>
    </div>
    <MenuArea oncontextmenu={aim} disabled={trash.status === "failed"}>
      {#if trash.status === "failed"}
        <div class="message" tabindex="-1" data-window-focus>
          <p>{trash.problem?.message}</p>
          <Button onclick={() => trash.refresh()}>Try again</Button>
        </div>
      {:else if trash.status === "ready" && trash.entries.length === 0}
        <div class="message" tabindex="-1" data-window-focus><p>The trash is empty</p></div>
      {:else}
        <Items
          bind:this={items}
          place="trash"
          entries={trash.entries}
          columns={trashColumns}
          isLoading={trash.status === "loading"}
          view="list"
          {selection}
          {active}
          onselect={(next) => (selection = next)}
          onshow={(first, last) => trash.need(first, last)}
        />
      {/if}
    </MenuArea>
    <footer>
      {#if trash.status === "ready"}
        <span>{formatCount(trash.entries.length)}</span>
        {#if selection.chosen.size > 0}<span>{selection.chosen.size.toLocaleString("en")} selected</span>{/if}
      {/if}
    </footer>
  </div>
  <MenuContent finalFocus="none">
    {#if selection.chosen.size > 0}
      <MenuItem value="restore"><Undo2 aria-hidden="true" />Restore</MenuItem>
    {:else}
      <MenuItem value="refresh"><RefreshCw aria-hidden="true" />Refresh</MenuItem>
    {/if}
  </MenuContent>
</Menu>

<style>
  .trash {
    display: flex;
    flex-direction: column;
    height: 100%;
    container: files / inline-size;
  }
  .tools {
    display: flex;
    flex: none;
    justify-content: space-between;
    padding: 0 var(--space-2) var(--space-2);
    border-bottom: 1px solid var(--line-faint);
  }
  .tools > :global(button) {
    height: var(--size-sm);
  }
  .tools > :global(.refresh) {
    width: var(--size-sm);
    padding: 0;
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
  @media (pointer: coarse) {
    .tools > :global(button) {
      height: var(--size-lg);
    }
    .tools > :global(.refresh) {
      width: var(--size-lg);
    }
  }
</style>
