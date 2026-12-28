<script lang="ts">
  import { Check, X } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { Checkbox, CheckboxIndicator } from "@ui-sdk/svelte/checkbox";
  import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/svelte/dialog";
  import { nameOf, parent } from "../apps/files/history";
  import { answerTransfer, type Detail, getTransfer } from "../lib/api";
  import { formatDate, formatSize } from "../lib/format";
  import type { Choice } from "../lib/types";
  import { failed } from "./notices";
  import { transfers } from "./transfers.svelte";

  let detail = $state.raw<Detail>();
  let isOpen = $state(false);
  let isForAll = $state(false);
  let isBusy = $state(false);
  const file = $derived(detail?.problems.find((problem) => problem.code === ""));
  const others = $derived((detail?.transfer.conflicts ?? 1) - 1);

  $effect(() => {
    const id = transfers.asking;
    if (id === undefined) return;
    getTransfer(id).then(
      (found) => {
        if (transfers.asking !== id) return;
        isForAll = false;
        take(found);
      },
      (error) => {
        failed("The files that already exist couldn't be loaded", error);
        transfers.asking = undefined;
      },
    );
  });

  /** Shows the next file, or closes after the last. */
  function take(found: Detail) {
    const isAsking = found.transfer.status === "asking" && found.problems.some((problem) => problem.code === "");
    // The last file stays while it closes.
    if (isAsking) detail = found;
    isOpen = isAsking;
    if (!isAsking) transfers.asking = undefined;
  }

  async function answer(choice: Choice) {
    if (!detail || !file || isBusy) return;
    isBusy = true;
    try {
      take(await answerTransfer(detail.transfer.id, choice, isForAll ? undefined : file.item));
    } catch (error) {
      failed("Not answered", error);
      isOpen = false;
      transfers.asking = undefined;
    } finally {
      isBusy = false;
      transfers.look();
    }
  }
</script>

<!-- Closing it answers nothing: the transfer waits in its window. -->
<Dialog
  bind:open={isOpen}
  onOpenChange={(next) => {
    if (!next) transfers.asking = undefined;
  }}
>
  <DialogBackdrop />
  <DialogContent class="conflicts">
    {#if file}
      <div data-slot="stack">
        <DialogTitle>{nameOf(file.target)} already exists</DialogTitle>
        <DialogDescription>In {nameOf(parent(file.target))}</DialogDescription>
      </div>
      <dl>
        <dt>Existing file</dt>
        <dd>{formatSize(file.there_size)}</dd>
        <dd>{formatDate(file.there_modified)}</dd>
        <dt>New file</dt>
        <dd>{formatSize(file.size)}</dd>
        <dd>{formatDate(file.modified)}</dd>
      </dl>
      {#if others > 0}
        <label data-slot="label">
          <Checkbox bind:checked={isForAll}><CheckboxIndicator><Check aria-hidden="true" /></CheckboxIndicator></Checkbox>
          Do the same for {others === 1 ? "the other file" : `the other ${others.toLocaleString("en")} files`}
        </label>
      {/if}
      <div data-slot="row">
        <Button disabled={isBusy} onclick={() => answer("skip")}>Skip</Button>
        <Button disabled={isBusy} onclick={() => answer("keep_both")}>Keep both</Button>
        <Button disabled={isBusy} onclick={() => answer("replace")}>Replace</Button>
      </div>
    {/if}
    <DialogClose aria-label="Close"><X aria-hidden="true" /></DialogClose>
  </DialogContent>
</Dialog>

<style>
  dl {
    display: grid;
    grid-template-columns: 1fr auto auto;
    gap: var(--space-2) var(--space-4);
    margin: 0;
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }
  dd {
    margin: 0;
    color: var(--muted);
  }
  dd:nth-of-type(odd) {
    text-align: end;
  }
  :global([data-slot="dialog-title"]) {
    overflow-wrap: anywhere;
  }
</style>
