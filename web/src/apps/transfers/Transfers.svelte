<script lang="ts">
  import { Copy, FolderInput, Trash2 } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { Progress, ProgressIndicator, ProgressTrack } from "@ui-sdk/svelte/progress";
  import { untrack } from "svelte";
  import type { AppProps } from "../../desktop/apps";
  import { failed } from "../../desktop/notices";
  import { transfers } from "../../desktop/transfers.svelte";
  import { cancelTransfer, clearTransfers, getTransfer, retryTransfer } from "../../lib/api";
  import { detailOf, fractionOf, isActive, titleOf } from "../../lib/transfers";
  import type { Problem, Transfer } from "../../lib/types";
  import { nameOf } from "../files/history";

  let { setTitle }: AppProps = $props();

  const ended = $derived(transfers.all.filter((transfer) => !isActive(transfer)));
  /** What went wrong, of the one that is open. */
  let opened = $state.raw<{ id: number; problems: Problem[] }>();

  $effect(() => untrack(() => setTitle("Transfers")));
  $effect(() => untrack(() => transfers.watch()));

  /** The list says what became of it, also when it was too late. */
  async function act(title: string, action: () => Promise<void>) {
    try {
      await action();
    } catch (error) {
      failed(title, error);
    }
    transfers.look();
  }

  function again({ id }: Transfer) {
    // The next time it can be something else that goes wrong.
    if (opened?.id === id) opened = undefined;
    void act("Not tried again", () => retryTransfer(id));
  }

  async function toggle({ id }: Transfer) {
    if (opened?.id === id) return void (opened = undefined);
    await act("The files couldn't be loaded", async () => {
      opened = { id, problems: (await getTransfer(id)).problems };
    });
  }
</script>

{#snippet texts(transfer: Transfer)}
  {const Icon = $derived(transfer.kind === "copy" ? Copy : transfer.kind === "move" ? FolderInput : Trash2)}
  <Icon aria-hidden="true" />
  <span class="title">{titleOf(transfer)}</span>
  <span class={["detail", { wrong: transfer.status === "failed" }]}>{detailOf(transfer, transfers.secondsLeft(transfer))}</span>
{/snippet}

<div class="transfers">
  {#if transfers.status === "failed"}
    <div class="message" tabindex="-1" data-window-focus>
      <p>The server doesn't answer</p>
      <Button onclick={() => transfers.look()}>Try again</Button>
    </div>
  {:else if transfers.status === "ready" && transfers.all.length === 0}
    <div class="message" tabindex="-1" data-window-focus><p>No transfers</p></div>
  {:else}
    <ul tabindex="-1" data-window-focus>
      {#each transfers.all as transfer (transfer.id)}
        <li>
          {#if transfer.status === "failed"}
            <button type="button" class="texts" aria-expanded={opened?.id === transfer.id} onclick={() => toggle(transfer)}>{@render texts(transfer)}</button>
          {:else}
            <div class="texts">{@render texts(transfer)}</div>
          {/if}
          {#if transfer.status === "asking"}
            <Button onclick={() => (transfers.asking = transfer.id)}>Answer</Button>
          {:else if transfer.status === "failed"}
            <Button onclick={() => again(transfer)}>Try again</Button>
          {/if}
          {#if isActive(transfer)}
            <Button disabled={transfer.status === "stopping"} onclick={() => act("Not cancelled", () => cancelTransfer(transfer.id))}>Cancel</Button>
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
  {#if ended.length > 0}
    <footer><Button data-variant="ghost" onclick={() => act("Not cleared", clearTransfers)}>Clear finished</Button></footer>
  {/if}
</div>

<style>
  .transfers {
    display: flex;
    flex-direction: column;
    height: 100%;
    container: transfers / inline-size;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .transfers > ul {
    flex: 1;
    min-height: 0;
    padding: 0 var(--space-2) var(--space-2);
    overflow-y: auto;
    outline: none;
    scrollbar-color: var(--line) transparent;
    scrollbar-width: thin;
  }
  .transfers > ul > li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2);
  }
  .transfers > ul > li + li {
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
    color: var(--muted);
    outline: none;
  }
  footer {
    display: flex;
    flex: none;
    justify-content: flex-end;
    padding: var(--space-1) var(--space-2);
    border-top: 1px solid var(--line-faint);
  }
  footer > :global(button) {
    height: var(--size-sm);
  }
</style>
