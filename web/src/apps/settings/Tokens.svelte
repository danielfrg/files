<script lang="ts">
  import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
    createConfirm,
  } from "@ui-sdk/svelte/alert-dialog";
  import { Button } from "@ui-sdk/svelte/button";
  import type { DialogContentState } from "@ui-sdk/svelte/dialog";
  import { Field, FieldLabel } from "@ui-sdk/svelte/field";
  import { Input } from "@ui-sdk/svelte/input";
  import { untrack } from "svelte";
  import { failed } from "../../desktop/notices";
  import { createToken, listTokens, removeToken } from "../../lib/api";
  import type { Grant, Token, User } from "../../lib/types";
  import Choice from "./Choice.svelte";
  import CopyField from "./CopyField.svelte";
  import Folders from "./Folders.svelte";
  import { endOf, foldersText, LASTS, tokenText } from "./rights";

  let { user }: { user: User } = $props();

  let tokens = $state.raw<Token[]>();
  let problem = $state("");
  let page = $state<"list" | "new" | "made">("list");
  let made = $state("");

  let name = $state("");
  let folders = $state.raw<Grant[]>([]);
  let lasts = $state("0");
  let error = $state("");
  let isBusy = $state(false);

  async function load() {
    problem = "";
    try {
      tokens = await listTokens();
    } catch (error) {
      problem = (error as Error).message;
    }
  }

  $effect(() => untrack(() => void load()));

  function begin() {
    name = error = "";
    folders = [];
    lasts = "0";
    page = "new";
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    isBusy = true;
    error = "";
    try {
      made = await createToken({ name, folders, expires: endOf(lasts, Date.now()) });
      page = "made";
      void load();
    } catch (problem) {
      error = (problem as Error).message;
    }
    isBusy = false;
  }

  const confirm = createConfirm<{ name: string }>();

  async function remove(token: Token) {
    if (!(await confirm({ name: token.name }))) return;
    try {
      await removeToken(token.id);
    } catch (error) {
      failed("The token wasn't removed", error);
    }
    void load();
  }
</script>

{#if page === "new"}
  <form onsubmit={submit}>
    <h2>New token</h2>
    <Field>
      <FieldLabel>Name</FieldLabel>
      <Input bind:value={name} maxlength={64} autocomplete="off" autofocus required />
    </Field>
    <Folders bind:folders />
    <Field>
      <FieldLabel>Ends</FieldLabel>
      <Choice items={LASTS} value={lasts} onchange={(next) => (lasts = next)} />
    </Field>
    {#if error}<p class="wrong" role="alert">{error}</p>{/if}
    <div class="actions">
      <Button type="submit" data-variant="solid" disabled={isBusy}>Create token</Button>
      <Button onclick={() => (page = "list")}>Cancel</Button>
    </div>
  </form>
{:else if page === "made"}
  <form
    onsubmit={(event) => {
      event.preventDefault();
      made = "";
      page = "list";
    }}
  >
    <h2>{name}</h2>
    <p>Copy the token now. It isn't shown again.</p>
    <CopyField label="Token" value={made} />
    <CopyField label="MCP address" value={`${location.origin}/mcp`} />
    <div class="actions"><Button type="submit" data-variant="solid">Done</Button></div>
  </form>
{:else if problem && !tokens}
  <div class="message">
    <p>{problem}</p>
    <Button onclick={load}>Try again</Button>
  </div>
{:else if tokens}
  <div class="top"><Button onclick={begin}>New token</Button></div>
  {#if tokens.length === 0}
    <div class="message"><p>No tokens</p></div>
  {:else}
    <ul class="rows">
      {#each tokens as token (token.id)}
        <li>
          <div class="texts">
            <span>{token.username === user.username ? token.name : `${token.name} (${token.username})`}</span>
            <span title={foldersText(token.folders)}>{foldersText(token.folders)}</span>
            <span>{tokenText(token, Date.now())}</span>
          </div>
          <Button aria-label={`Remove ${token.name}`} onclick={() => remove(token)}>Remove</Button>
        </li>
      {/each}
    </ul>
  {/if}
{/if}

<AlertDialog controller={confirm.controller}>
  <AlertDialogBackdrop />
  <AlertDialogContent>
    {#snippet children(state: DialogContentState<{ name: string }>)}
      <div data-slot="stack">
        <AlertDialogTitle>Remove {state.payload?.name}?</AlertDialogTitle>
        <AlertDialogDescription>What uses this token can't get to the files any more.</AlertDialogDescription>
      </div>
      <div data-slot="row">
        <AlertDialogClose>Cancel</AlertDialogClose>
        <AlertDialogClose data-variant="destructive" value="confirm">Remove</AlertDialogClose>
      </div>
    {/snippet}
  </AlertDialogContent>
</AlertDialog>

<style>
  form > p:not(.wrong) {
    font-size: var(--text-sm);
  }
</style>
