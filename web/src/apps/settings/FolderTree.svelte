<script lang="ts">
  import { ChevronRight, LoaderCircle, RotateCw } from "@lucide/svelte";
  import { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/svelte/tree";
  import { onMount } from "svelte";
  import { listFolder } from "../../lib/api";
  import EntryIcon from "../files/EntryIcon.svelte";
  import { join } from "../files/history";

  let { onchoose }: { onchoose: (path: string) => void } = $props();

  let problem = $state("");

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

  onMount(() => void load("/").catch((error: Error) => (problem = error.message)));
</script>

{#snippet branches(folders: Branch[])}
  {#each folders as folder (folder.path)}
    {const inside = $derived(loaded[folder.path])}
    <TreeItem value={folder.path} label={folder.name} branch={inside?.length !== 0}>
      <TreeItemLabel>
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

{#if problem}
  <p role="alert">{problem}</p>
{:else}
  <Tree
    aria-label="Folders"
    mode="none"
    expandOnPress={false}
    {expanded}
    onExpandedChange={(next) => (expanded = next)}
    loadChildren={(folder, { signal }) => load(folder, signal)}
    onAction={(folder) => onchoose(folder)}
  >
    {@render branches([{ name: "All files", path: "/" }])}
  </Tree>
{/if}

<style>
  p {
    padding: var(--space-3);
    color: var(--muted);
  }
</style>
