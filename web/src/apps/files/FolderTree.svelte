<script lang="ts">
  import { ChevronRight, LoaderCircle, RotateCw } from "@lucide/svelte";
  import { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/svelte/tree";
  import { listFolder } from "../../lib/api";
  import { untrack } from "svelte";
  import EntryIcon from "./EntryIcon.svelte";
  import { join, nameOf, parts, renamed } from "./history";
  import type { Change } from "../../lib/changes";

  type Props = {
    path: string;
    onvisit: (path: string) => void;
    /** Whether what is dragged can go to this folder. */
    ondragto: (event: DragEvent, path: string) => boolean;
    ondropto: (event: DragEvent, path: string) => void;
  };

  let { path, onvisit, ondragto, ondropto }: Props = $props();

  /** The folder that what is dragged would go to. */
  let dropAt = $state<string>();

  type Branch = { name: string; path: string };

  /** The folders in each folder that was opened. */
  let loaded = $state.raw<Record<string, Branch[]>>({});
  let expanded = $state.raw(["/"]);

  async function load(folder: string, signal?: AbortSignal) {
    const folders: Branch[] = [];
    // Folders come before files.
    for (let isMore = true; isMore; ) {
      const { entries, total } = await listFolder(folder, { offset: folders.length, limit: 1000, signal });
      const found = entries.filter((entry) => entry.kind === "folder" && entry.openable);
      folders.push(...found.map(({ name }) => ({ name, path: join(folder, name) })));
      isMore = entries.length > 0 && found.length === entries.length && folders.length < total;
    }
    loaded = { ...loaded, [folder]: folders };
  }

  /** Asks again for the folders that lead to the one that is open, and for those in it. */
  export function refresh() {
    void follow(path, true);
  }

  /** Shows what changed, where it was loaded. */
  export function change({ folders, moved }: Change) {
    if (moved) {
      const now = (path: string) => renamed(path, moved.from, moved.to);
      loaded = Object.fromEntries(
        Object.entries(loaded).map(([folder, inside]) => [
          now(folder),
          inside.map((branch) => ({ name: nameOf(now(branch.path)), path: now(branch.path) })),
        ]),
      );
      expanded = expanded.map(now);
    }
    for (const folder of folders) {
      // The window says what is wrong with a folder.
      if (loaded[folder]) load(folder).catch(() => {});
    }
  }

  async function follow(to: string, again = false) {
    try {
      for (const { path: folder } of parts(to)) {
        const isShown = loaded[folder] !== undefined;
        const isNeeded = folder === "/" || folder !== to;
        if (again ? isShown || isNeeded : isNeeded && !isShown) await load(folder);
      }
    } catch {
      // The window says what is wrong with the folder.
    }
    if (to !== path) return;
    const above = parts(to).slice(0, -1).map((part) => part.path);
    expanded = [...new Set([...expanded, ...above])];
  }

  $effect(() => {
    const to = path;
    untrack(() => void follow(to));
  });
</script>

{#snippet branches(folders: Branch[])}
  {#each folders as folder (folder.path)}
    {const inside = $derived(loaded[folder.path])}
    <TreeItem value={folder.path} label={folder.name} branch={inside?.length !== 0}>
      <TreeItemLabel
        class={dropAt === folder.path ? "target" : undefined}
        ondragover={(event: DragEvent) => (dropAt = ondragto(event, folder.path) ? folder.path : undefined)}
        ondragleave={() => (dropAt = undefined)}
        ondrop={(event: DragEvent) => {
          dropAt = undefined;
          ondropto(event, folder.path);
        }}
      >
        {#if inside?.length !== 0}
          <TreeItemIndicator>
            {#snippet children(state)}
              {#if state.loading}<LoaderCircle aria-hidden="true" />
              {:else if state.failed}<RotateCw aria-hidden="true" />
              {:else}<ChevronRight aria-hidden="true" />{/if}
            {/snippet}
          </TreeItemIndicator>
        {/if}
        <EntryIcon type="folder" />
        <span title={folder.name}>{folder.name}</span>
      </TreeItemLabel>
      {#if inside?.length}
        <TreeGroup>{@render branches(inside)}</TreeGroup>
      {/if}
    </TreeItem>
  {/each}
{/snippet}

<Tree
  aria-label="Folders"
  mode="none"
  current={path}
  expandOnPress={false}
  {expanded}
  onExpandedChange={(next) => (expanded = next)}
  loadChildren={(folder, { signal }) => load(folder, signal)}
  onAction={(folder) => onvisit(folder)}
>
  {@render branches([{ name: "Files", path: "/" }])}
</Tree>

<style>
  :global([data-slot="tree-label"].target) {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
</style>
