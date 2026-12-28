<script lang="ts">
  import { kindOf } from "../../lib/format";
  import type { Entry } from "../../lib/types";
  import { fileColumns } from "./columns";
  import EntryIcon from "./EntryIcon.svelte";

  let { entry }: { entry: Entry } = $props();
</script>

<div class="details" data-details>
  <EntryIcon type={kindOf(entry).type} />
  <h2>{entry.name}</h2>
  <dl>
    {#each fileColumns as { id, label, text } (id)}
      {const value = $derived(text(entry))}
      {#if value}<div><dt>{label}</dt><dd>{value}</dd></div>{/if}
    {/each}
  </dl>
</div>

<style>
  .details {
    --icon-size: 48px;
    --icon-stroke: 1.25;
    flex: 1 0 272px;
    min-width: 0;
    padding: var(--space-4);
    overflow-y: auto;
    font-size: var(--text-sm);
    user-select: text;
  }
  h2 {
    margin: var(--space-4) 0;
    font-size: var(--text-sm);
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  dl {
    margin: 0;
  }
  dl > div {
    display: flex;
    gap: var(--space-4);
    padding-block: var(--space-1);
  }
  dt {
    flex: 0 0 64px;
    color: var(--muted);
  }
  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
</style>
