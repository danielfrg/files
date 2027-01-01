<script lang="ts">
  import { SlidingIndicator } from "../../design-system/custom/sliding-indicator";
  import { desktop } from "../../desktop/desktop.svelte";
  import { dragOver, drop } from "../../desktop/dragging";
  import Icon from "../../icons/Icon.svelte";
  import { isIn, nameOf } from "./history";

  type Props = { path: string; onvisit: (path: string) => void; ontrash: () => void };

  let { path, onvisit, ontrash }: Props = $props();

  const folders = $derived(desktop.folders.filter((folder) => folder !== "/"));
  /** The closest one to the folder that is open. */
  const here = $derived(folders.filter((folder) => isIn(path, folder)).reduce((best, folder) => (folder.length > best.length ? folder : best), "/"));
  /** The folder that what is dragged would go to. */
  let dropAt = $state<string>();
</script>

{#snippet place(to: string, name: string)}
  <button
    type="button"
    title={to}
    class={["ds-nav-item", { target: dropAt === to }]}
    aria-current={to === here ? "true" : undefined}
    onclick={() => onvisit(to)}
    ondragover={(event) => (dropAt = dragOver(event, to) ? to : undefined)}
    ondragleave={() => (dropAt = undefined)}
    ondrop={(event) => {
      dropAt = undefined;
      void drop(event, to);
    }}
  >
    <Icon shape="folder" /><span class="ds-nav-label">{name}</span>
  </button>
{/snippet}

<nav class="ds-nav" aria-label="Places">
  <SlidingIndicator axis="y" variant="pill" key={here} />
  {@render place("/", "All files")}
  {#if folders.length > 0}
    <hr />
    {#each folders as folder (folder)}{@render place(folder, nameOf(folder))}{/each}
  {/if}
  <hr />
  <button class="ds-nav-item" type="button" onclick={ontrash}><Icon shape="trash" /><span class="ds-nav-label">Trash</span></button>
</nav>

<style>
  nav {
    flex: none;
    width: 196px;
    padding: var(--space-2);
    overflow-y: auto;
    border-inline-end: 1px solid var(--line-faint);
    background: var(--side);
    scrollbar-color: var(--line) transparent;
    scrollbar-width: thin;
  }
  /* One target for what is dragged. */
  button > :global(*) {
    pointer-events: none;
  }
  button.target {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  hr {
    height: 1px;
    margin: var(--space-2) 10px;
    border: 0;
    background: var(--line-faint);
  }
  @container files (max-width: 640px) {
    nav {
      display: none;
    }
  }
</style>
