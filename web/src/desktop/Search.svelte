<script lang="ts">
  import { Search } from "@lucide/svelte";
  import { useAsyncOptions } from "@ui-sdk/svelte/async-options";
  import {
    Autocomplete,
    AutocompleteContent,
    AutocompleteEmpty,
    AutocompleteInput,
    AutocompleteItem,
    AutocompleteList,
    AutocompleteStatus,
  } from "@ui-sdk/svelte/autocomplete";
  import { nameOf, parent } from "../apps/files/history";
  import Icon from "../icons/Icon.svelte";
  import { searchFiles } from "../lib/api";
  import { kindOf } from "../lib/format";
  import type { Found, Match } from "../lib/types";

  let { onopen }: { onopen: (match: Match) => void } = $props();

  let text = $state("");
  let found = $state.raw<Found>({ matches: [], complete: true });
  const matches = $derived(new Map(found.matches.map((match) => [match.path, match])));

  /** The server goes on with a search nobody waits for any more, so there is never more than one. */
  let running: Promise<Found> | undefined;

  const results = useAsyncOptions(
    async (query: string, { signal }: { signal: AbortSignal }): Promise<string[]> => {
      while (running) await running.catch(() => {});
      signal.throwIfAborted();
      if (!query.trim()) return [];
      running = searchFiles(query).finally(() => (running = undefined));
      const next = await running;
      if (!signal.aborted) found = next;
      return next.matches.map((match) => match.path);
    },
    { debounce: 250 },
  );

  function open(path: string) {
    const match = matches.get(path);
    text = "";
    results.setQuery("");
    if (match) onopen(match);
  }
</script>

<div class="search">
  <Search aria-hidden="true" />
  <Autocomplete
    items={results.state.items}
    filter={false}
    status={results.state.status}
    autoHighlight
    bind:value={() => text, (next) => (text = next)}
    onValueChange={(next, details) => {
      if (details.reason === "item-press") {
        details.cancel();
        open(next);
      } else results.setQuery(next);
    }}
  >
    <AutocompleteInput type="search" aria-label="Search files" placeholder="Search files" autocapitalize="none" spellcheck={false} />
    <AutocompleteContent class="found" align="center" sideOffset={10}>
      <AutocompleteEmpty>
        {#snippet children(state)}
          {#if results.state.status === "error"}The search didn't work{:else if state.empty && !state.loading && text.trim()}Nothing found{/if}
        {/snippet}
      </AutocompleteEmpty>
      <AutocompleteList>
        {#snippet children(state)}
          {#each state.items as string[] as path (path)}
            {const name = $derived(nameOf(path))}
            <AutocompleteItem value={path} aria-label={path}>
              <Icon shape={kindOf({ name, kind: matches.get(path)?.kind ?? "file" }).type} />
              <span class="name">{name}</span>
              <span class="place">{parent(path)}</span>
            </AutocompleteItem>
          {/each}
        {/snippet}
      </AutocompleteList>
      <AutocompleteStatus>
        {#snippet children(state)}{state.loading ? "Searching" : state.count > 0 && !found.complete ? "There can be more" : ""}{/snippet}
      </AutocompleteStatus>
    </AutocompleteContent>
  </Autocomplete>
</div>

<style>
  .search {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    height: 44px;
    padding-inline: var(--space-3);
    border-radius: 10px;
    background: var(--surface-1);
    box-shadow: var(--shadow-2);
  }
  .search:focus-within {
    box-shadow: 0 0 0 2px var(--accent), var(--shadow-float);
  }
  .search > :global(svg) {
    flex: none;
    width: 16px;
    height: 16px;
    color: var(--muted);
  }
  .search :global([data-slot="autocomplete-input"]) {
    flex: 1;
    width: 100%;
    max-width: none;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: 0;
    outline: none;
    background: none;
    box-shadow: none;
    font-size: var(--text-sm);
  }
  .search :global([data-slot="autocomplete-input"][type="search"]:hover) {
    box-shadow: none;
  }
  :global([data-slot="autocomplete-content"].found) {
    width: min(560px, calc(100vw - 2 * var(--space-2)));
    max-width: none;
  }
  :global(.found [data-slot="autocomplete-item"]) {
    gap: var(--space-2);
  }
  .name {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .place {
    flex: 1 1 0;
    min-width: 64px;
    overflow: hidden;
    color: var(--muted);
    font-size: var(--text-xs);
    text-align: end;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Only its icon, until somebody searches. */
  @media (max-width: 699px) {
    .search {
      position: relative;
      width: 44px;
      padding-inline: 14px;
    }
    .search :global([data-slot="autocomplete-input"]) {
      position: absolute;
      inset: 0;
      opacity: 0;
    }
    .search:focus-within {
      position: absolute;
      z-index: 1;
      inset: var(--space-2);
      width: auto;
    }
    .search:focus-within :global([data-slot="autocomplete-input"]) {
      position: static;
      opacity: 1;
    }
  }
  /* Smaller, and iOS zooms in. */
  @media (pointer: coarse) {
    .search :global([data-slot="autocomplete-input"]) {
      font-size: 16px;
    }
  }
</style>
