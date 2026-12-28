<script lang="ts">
  import { FolderPlus } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import FolderTree from "./FolderTree.svelte";

  let { onadd }: { onadd: (path: string) => void } = $props();

  let isChoosing = $state(false);

  const show = (element: HTMLElement) => element.scrollIntoView({ block: "nearest" });
</script>

<Button aria-expanded={isChoosing} onclick={() => (isChoosing = !isChoosing)}><FolderPlus aria-hidden="true" />Add folder</Button>
{#if isChoosing}
  <div {@attach show}>
    <FolderTree
      onchoose={(path) => {
        onadd(path);
        isChoosing = false;
      }}
    />
  </div>
{/if}

<style>
  div {
    height: 220px;
    margin-top: var(--space-2);
    overflow: auto;
    border: 1px solid var(--line);
    border-radius: var(--radius-surface);
    scrollbar-color: var(--line) transparent;
    scrollbar-width: thin;
  }
  div :global([data-slot="tree"]) {
    width: 100%;
    box-shadow: none;
    font-size: var(--text-sm);
  }
  div :global([data-slot="tree-label"]) {
    height: 30px;
  }
</style>
