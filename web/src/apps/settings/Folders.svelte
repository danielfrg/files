<script lang="ts">
  import { FolderPlus, X } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import type { Grant } from "../../lib/types";
  import FolderTree from "../files/FolderTree.svelte";
  import Choice from "./Choice.svelte";
  import { add, folderName } from "./rights";

  let { folders = $bindable() }: { folders: Grant[] } = $props();

  let isChoosing = $state(false);

  const RIGHTS = [
    { value: "read", label: "Read only" },
    { value: "write", label: "Read and write" },
  ];
</script>

<fieldset>
  <legend>Folders</legend>
  {#if folders.length > 0}
    <ul>
      {#each folders as folder (folder.path)}
        <li>
          <span title={folder.path}>{folderName(folder.path)}</span>
          <Choice
            items={RIGHTS}
            label={`Rights for ${folderName(folder.path)}`}
            value={folder.write ? "write" : "read"}
            onchange={(right) => (folders = folders.map((one) => (one.path === folder.path ? { ...one, write: right === "write" } : one)))}
          />
          <Button
            data-variant="ghost"
            class="remove"
            aria-label={`Remove ${folderName(folder.path)}`}
            title="Remove"
            onclick={() => (folders = folders.filter((one) => one.path !== folder.path))}><X aria-hidden="true" /></Button
          >
        </li>
      {/each}
    </ul>
  {/if}
  <Button aria-expanded={isChoosing} onclick={() => (isChoosing = !isChoosing)}><FolderPlus aria-hidden="true" />Add folder</Button>
  {#if isChoosing}
    <div class="tree">
      <FolderTree
        path="/"
        onvisit={(path) => {
          folders = add(folders, path);
          isChoosing = false;
        }}
        ondragto={() => false}
        ondropto={() => {}}
      />
    </div>
  {/if}
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0 0 var(--space-2);
    font-weight: 500;
  }
  ul {
    margin: 0 0 var(--space-2);
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding-block: var(--space-1);
  }
  li > span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: var(--text-sm);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  li :global([data-slot="select-trigger"]) {
    width: 150px;
  }
  li :global(.remove) {
    width: var(--size);
    padding: 0;
  }
  .tree {
    height: 220px;
    margin-top: var(--space-2);
    overflow: auto;
    border: 1px solid var(--line);
    border-radius: var(--radius-control);
  }
  .tree :global([data-slot="tree"]) {
    width: 100%;
    box-shadow: none;
    font-size: var(--text-sm);
  }
  .tree :global([data-slot="tree-label"]) {
    height: 30px;
  }
</style>
