<script lang="ts">
  import { X } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/svelte/segmented-control";
  import Icon from "../../icons/Icon.svelte";
  import type { Grant } from "../../lib/types";
  import AddFolder from "./AddFolder.svelte";
  import { add, arranged, folderName } from "./rights";

  let { folders = $bindable() }: { folders: Grant[] } = $props();
</script>

<fieldset>
  <legend>Folders</legend>
  {#if folders.length > 0}
    <ul class="box">
      {#each arranged(folders) as { path, write, name, depth } (path)}
        <li style:padding-inline-start={`${12 + depth * 20}px`}>
          <Icon shape="folder" />
          <span title={path}>{name}</span>
          <SegmentedControl
            aria-label={`Rights for ${folderName(path)}`}
            value={write ? "write" : "read"}
            onValueChange={(right) => (folders = folders.map((one) => (one.path === path ? { ...one, write: right === "write" } : one)))}
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="read">Read only</SegmentedControlItem>
            <SegmentedControlItem value="write">Read and write</SegmentedControlItem>
          </SegmentedControl>
          <Button
            data-variant="ghost"
            class="small"
            aria-label={`Remove ${folderName(path)}`}
            title="Remove"
            onclick={() => (folders = folders.filter((one) => one.path !== path))}><X aria-hidden="true" /></Button
          >
        </li>
      {/each}
    </ul>
  {/if}
  <AddFolder onadd={(path) => (folders = add(folders, path))} />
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
    margin-bottom: var(--space-2);
  }
  li :global([data-slot="segmented-control"]) {
    flex: none;
    height: var(--size-sm);
    font-size: var(--text-xs);
  }
  @container settings (max-width: 480px) {
    li {
      flex-wrap: wrap;
      padding-block: var(--space-2);
    }
    li :global([data-slot="segmented-control"]) {
      order: 1;
      width: 100%;
    }
    li :global([data-slot="segmented-control-item"]) {
      flex: 1;
    }
  }
</style>
