<script lang="ts">
  import { ArrowLeft, ChevronRight } from "@lucide/svelte";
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
  import { changeUser, createUser, listUsers, removeUser } from "../../lib/api";
  import type { Grant, Person, User } from "../../lib/types";
  import Choice from "./Choice.svelte";
  import Folders from "./Folders.svelte";
  import PasswordField from "./PasswordField.svelte";
  import { foldersTexts } from "./rights";

  let { user }: { user: User } = $props();

  const ROLES = [
    { value: "member", label: "Member" },
    { value: "admin", label: "Admin" },
  ];

  let users = $state.raw<Person[]>();
  let problem = $state("");
  /** The one whose page is open. */
  let opened = $state.raw<Person | "new">();

  let username = $state("");
  let password = $state("");
  let role = $state<User["role"]>("member");
  let folders = $state.raw<Grant[]>([]);
  let error = $state("");
  let isBusy = $state(false);

  async function load() {
    problem = "";
    try {
      users = await listUsers();
    } catch (error) {
      problem = (error as Error).message;
    }
  }

  $effect(() => untrack(() => void load()));

  function open(person: Person | "new") {
    username = password = error = "";
    role = person === "new" ? "member" : person.role;
    folders = person === "new" ? [] : person.folders;
    opened = person;
  }

  /** Goes back to the list when it went well. */
  async function act(action: () => Promise<Person[]>) {
    isBusy = true;
    error = "";
    try {
      const next = await action();
      // Whoever changed their own role sees another desktop now.
      if (next.find(({ username }) => username === user.username)?.role !== user.role) location.reload();
      users = next;
      opened = undefined;
    } catch (problem) {
      error = (problem as Error).message;
    }
    isBusy = false;
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    const person = opened;
    if (!person) return;
    void act(() =>
      person === "new" ? createUser({ username, password, role, folders }) : changeUser(person.id, { role, folders, password: password || undefined }),
    );
  }

  const confirm = createConfirm<{ name: string }>();

  async function remove(person: Person) {
    if (await confirm({ name: person.username })) await act(() => removeUser(person.id));
  }
</script>

{#if opened}
  {const person = $derived(opened)}
  <form onsubmit={submit}>
    <div class="top">
      <Button data-variant="ghost" class="small" aria-label="Back" title="Back" onclick={() => (opened = undefined)}><ArrowLeft aria-hidden="true" /></Button>
      <h2>{person === "new" ? "New user" : person.username}</h2>
      {#if person !== "new" && person.username !== user.username}
        <Button data-variant="destructive" disabled={isBusy} onclick={() => remove(person)}>Remove user</Button>
      {/if}
    </div>
    {#if person === "new"}
      <Field>
        <FieldLabel>Username</FieldLabel>
        <Input bind:value={username} maxlength={64} autocomplete="off" data-1p-ignore data-bwignore data-lpignore="true" autocapitalize="none" spellcheck={false} autofocus required />
      </Field>
    {/if}
    {#if person === "new" || person.username !== user.username}
      <PasswordField label={person === "new" ? "Password" : "New password"} autocomplete="new-password" bind:value={password} required={person === "new"} />
    {/if}
    <Field>
      <FieldLabel>Role</FieldLabel>
      <Choice items={ROLES} value={role} onchange={(next) => (role = next as User["role"])} />
    </Field>
    {#if role === "member"}<Folders bind:folders />{/if}
    {#if error}<p class="wrong" role="alert">{error}</p>{/if}
    <div class="actions">
      <Button type="submit" data-variant="solid" disabled={isBusy}>{person === "new" ? "Create user" : "Save"}</Button>
    </div>
  </form>
{:else if problem && !users}
  <div class="message">
    <p>{problem}</p>
    <Button onclick={load}>Try again</Button>
  </div>
{:else if users}
  <div class="top">
    <h2>Users</h2>
    <Button onclick={() => open("new")}>New user</Button>
  </div>
  <ul class="box">
    {#each users as person (person.id)}
      <li>
        <button type="button" onclick={() => open(person)}>
          <span class="letter" aria-hidden="true">{person.username.slice(0, 1).toUpperCase()}</span>
          <span class="texts">
            <span>{person.username}</span>
            {#each person.role === "admin" ? ["Admin"] : foldersTexts(person.folders) as text (text)}<span title={text}>{text}</span>{/each}
          </span>
          <ChevronRight aria-hidden="true" />
        </button>
      </li>
    {/each}
  </ul>
{/if}

<AlertDialog controller={confirm.controller}>
  <AlertDialogBackdrop />
  <AlertDialogContent>
    {#snippet children(state: DialogContentState<{ name: string }>)}
      <div data-slot="stack">
        <AlertDialogTitle>Remove {state.payload?.name}?</AlertDialogTitle>
        <AlertDialogDescription>They can't log in any more, and their tokens end. No files are deleted.</AlertDialogDescription>
      </div>
      <div data-slot="row">
        <AlertDialogClose>Cancel</AlertDialogClose>
        <AlertDialogClose data-variant="destructive" value="confirm">Remove</AlertDialogClose>
      </div>
    {/snippet}
  </AlertDialogContent>
</AlertDialog>

<style>
  :global(.settings) .box > li {
    padding: 0;
  }
  li > button {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: flex-start;
    gap: var(--space-3);
    min-width: 0;
    height: auto;
    min-height: 60px;
    padding: 0 var(--space-3);
    border: 0;
    border-radius: 0;
    background: none;
    box-shadow: none;
    color: var(--ink);
    font: inherit;
    text-align: start;
    white-space: normal;
  }
  li > button:hover {
    background: color-mix(in oklab, var(--ink) 4%, transparent);
  }
  li > button:focus-visible {
    outline-offset: -2px;
  }
  li > button > :global(svg) {
    flex: none;
    width: 16px;
    color: var(--muted);
  }
  .letter {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--tint);
    font-weight: 600;
  }
</style>
