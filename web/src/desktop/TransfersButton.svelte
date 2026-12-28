<script lang="ts">
  import { ArrowLeftRight, Copy, FolderInput, Trash2, Upload } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/svelte/popover";
  import { Progress, ProgressIndicator, ProgressTrack } from "@ui-sdk/svelte/progress";
  import { untrack } from "svelte";
  import { nameOf } from "../apps/files/history";
  import { cancelTransfer, clearTransfers, getTransfer, retryTransfer } from "../lib/api";
  import { detailOf, fractionOf, isActive, titleOf } from "../lib/transfers";
  import type { Problem, Transfer } from "../lib/types";
  import { failed } from "./notices";
  import { transfers } from "./transfers.svelte";
  import { uploads } from "./uploads.svelte";

  const all = $derived([...uploads.all, ...transfers.all]);
  const active = $derived(uploads.active.length + transfers.active.length);
  const ended = $derived(all.filter((transfer) => !isActive(transfer)));
  /** What went wrong, of the one that is open. */
  let opened = $state.raw<{ id: number; problems: Problem[] }>();

  // Somebody else can start one while it is open.
  $effect(() => (transfers.isShown ? untrack(() => transfers.watch()) : undefined));

  const MOST_PROBLEMS = 100;

  let header = $state<HTMLElement>();

  // A button that was pressed can be gone or disabled now. Without the focus the list would close.
  $effect(() => {
    void all;
    const focused = document.activeElement;
    if (header && (focused === document.body || focused?.matches(":disabled"))) header.closest<HTMLElement>("[data-slot=popover-content]")?.focus();
  });

  /** The list says what became of it, also when it was too late. */
  async function act(title: string, action: () => Promise<void>) {
    try {
      await action();
    } catch (error) {
      failed(title, error);
    }
    transfers.look();
  }

  function again({ id, kind }: Transfer) {
    // The next time it can be something else that goes wrong.
    if (opened?.id === id) opened = undefined;
    if (kind === "upload") return uploads.retry(id);
    void act("Not tried again", () => retryTransfer(id));
  }

  /** The question comes instead of the list, and not above it. */
  function answer({ id, kind }: Transfer) {
    transfers.isShown = false;
    if (kind === "upload") uploads.asking = id;
    else transfers.asking = id;
  }

  function cancel({ id, kind }: Transfer) {
    if (kind === "upload") uploads.cancel(id);
    else void act("Not cancelled", () => cancelTransfer(id));
  }

  function clear() {
    uploads.clear();
    if (transfers.all.some((transfer) => !isActive(transfer))) void act("Not cleared", clearTransfers);
  }

  async function toggle({ id, kind }: Transfer) {
    if (opened?.id === id) return void (opened = undefined);
    if (kind === "upload") return void (opened = { id, problems: uploads.problems(id).slice(0, MOST_PROBLEMS) });
    await act("The files couldn't be loaded", async () => {
      opened = { id, problems: (await getTransfer(id)).problems };
    });
  }
</script>

{#snippet texts(transfer: Transfer)}
  {const Icon = $derived(transfer.kind === "copy" ? Copy : transfer.kind === "move" ? FolderInput : transfer.kind === "upload" ? Upload : Trash2)}
  <Icon aria-hidden="true" />
  <span class="title">{titleOf(transfer)}</span>
  <span class={["detail", { wrong: transfer.status === "failed" }]}>{detailOf(transfer, (transfer.kind === "upload" ? uploads : transfers).secondsLeft(transfer))}</span>
{/snippet}

<Popover bind:open={transfers.isShown}>
<PopoverTrigger data-variant="ghost" class="transfers-button" aria-label={active > 0 ? `Transfers, ${active} active` : "Transfers"} title="Transfers">
  <ArrowLeftRight aria-hidden="true" />
  {#if active > 0}<span class="count" aria-hidden="true">{active}</span>{/if}
</PopoverTrigger>
<PopoverContent align="end" sideOffset={6} class="transfers">
  <header bind:this={header}>
    <PopoverTitle>Transfers</PopoverTitle>
    {#if ended.length > 0}<Button data-variant="ghost" onclick={clear}>Clear finished</Button>{/if}
  </header>
  {#if transfers.status === "failed" && uploads.all.length === 0}
    <div class="message">
      <p>The server doesn't answer</p>
      <Button onclick={() => transfers.look()}>Try again</Button>
    </div>
  {:else if transfers.status === "ready" && all.length === 0}
    <div class="message"><p>No transfers</p></div>
  {:else}
    <ul class="list">
      {#each all as transfer (transfer.id)}
        <li>
          {#if transfer.status === "failed"}
            <button type="button" class="texts" aria-expanded={opened?.id === transfer.id} onclick={() => toggle(transfer)}>{@render texts(transfer)}</button>
          {:else}
            <div class="texts">{@render texts(transfer)}</div>
          {/if}
          {#if transfer.status === "asking"}
            <Button onclick={() => answer(transfer)}>Answer</Button>
          {:else if transfer.status === "failed"}
            <Button onclick={() => again(transfer)}>Try again</Button>
          {/if}
          {#if isActive(transfer)}
            <Button disabled={transfer.status === "stopping"} onclick={() => cancel(transfer)}>Cancel</Button>
          {/if}
          {#if transfer.status === "running" || transfer.status === "stopping"}
            {const fraction = $derived(fractionOf(transfer))}
            <Progress value={fraction === undefined ? null : fraction * 100} aria-label={titleOf(transfer)}>
              <ProgressTrack><ProgressIndicator /></ProgressTrack>
            </Progress>
          {/if}
          {#if opened?.id === transfer.id && transfer.status === "failed"}
            <ul class="problems">
              {#each opened.problems as problem (problem.item)}
                <li title={problem.source}><span>{nameOf(problem.target || problem.source)}</span><span>{problem.detail}</span></li>
              {/each}
              {#if transfer.failed > opened.problems.length}<li><span>And {(transfer.failed - opened.problems.length).toLocaleString("en")} more</span></li>{/if}
            </ul>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</PopoverContent>
</Popover>

<style>
  :global([data-slot="popover-trigger"].transfers-button) {
    position: relative;
    width: var(--size);
    padding: 0;
  }
  .count {
    position: absolute;
    top: 1px;
    right: 1px;
    min-width: 16px;
    height: 16px;
    padding-inline: 4px;
    border-radius: 8px;
    background: var(--ink);
    color: var(--surface-1);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    line-height: 16px;
  }
  :global([data-slot="popover-content"].transfers) {
    gap: 0;
    width: 400px;
    max-width: calc(100vw - 2 * var(--space-2));
    max-height: min(480px, var(--available-height));
    padding: 0;
    overflow: hidden;
  }
  header {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
    padding-inline: var(--space-4) var(--space-2);
  }
  header > :global(button) {
    height: var(--size-sm);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .list {
    flex: 1;
    min-height: 0;
    padding: 0 var(--space-2) var(--space-2);
    overflow-y: auto;
    outline: none;
    scrollbar-color: var(--line) transparent;
    scrollbar-width: thin;
  }
  .list > li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2);
  }
  .list > li + li {
    border-top: 1px solid var(--line-faint);
  }
  .texts {
    display: grid;
    flex: 1;
    grid-template-columns: 18px minmax(0, 1fr);
    align-items: center;
    justify-content: start;
    gap: 0 10px;
    min-width: 0;
    height: auto;
    padding: var(--space-1) var(--space-2);
    border: 0;
    border-radius: var(--radius-row);
    background: none;
    box-shadow: none;
    color: var(--ink);
    font: inherit;
    font-size: var(--text-sm);
    text-align: start;
  }
  button.texts:hover {
    background: color-mix(in oklab, var(--ink) 4%, transparent);
  }
  .texts :global(svg) {
    width: 18px;
    height: 18px;
    color: var(--muted);
  }
  .title,
  .problems span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    grid-column: 2;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .detail.wrong {
    color: var(--danger);
  }
  li > :global([data-slot="progress"]) {
    flex-basis: 100%;
    width: auto;
    margin-inline: 36px var(--space-2);
  }
  .problems {
    flex-basis: 100%;
    margin-inline: 36px var(--space-2);
    color: var(--muted);
    font-size: var(--text-sm);
  }
  .problems li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-4);
    padding-block: 3px;
  }
  .problems span:first-child {
    color: var(--ink);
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
  }
</style>
