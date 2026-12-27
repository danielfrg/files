<script lang="ts">
  import { Eye, EyeOff } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { Field, FieldLabel } from "@ui-sdk/svelte/field";
  import { Input } from "@ui-sdk/svelte/input";
  import { PasswordInput, PasswordInputControl, PasswordInputToggle } from "@ui-sdk/svelte/password-input";
  import FilesIcon from "../../apps/files/FilesIcon.svelte";
  import Layout from "../../desktop/Layout.svelte";
  import Wallpaper from "../../desktop/Wallpaper.svelte";
  import { logIn } from "../../lib/api";

  let error = $state("");
  let isBusy = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    isBusy = true;
    error = "";
    try {
      await logIn(String(form.get("username")), String(form.get("password")));
      location.assign("/");
    } catch (problem) {
      error = (problem as Error).message;
      isBusy = false;
    }
  }
</script>

<svelte:head><title>Log in to Files</title></svelte:head>

<Layout>
  <main>
    <Wallpaper />
    <form onsubmit={submit}>
      <h1><span><FilesIcon /></span>Files</h1>
      <Field name="username">
        <FieldLabel>Username</FieldLabel>
        <Input name="username" autocomplete="username" autocapitalize="none" spellcheck={false} autofocus required />
      </Field>
      <Field name="password">
        <FieldLabel>Password</FieldLabel>
        <PasswordInput>
          <PasswordInputControl name="password" autocomplete="current-password" required />
          <PasswordInputToggle aria-label="Show password">
            {#snippet children(state)}
              {#if state.visible}<EyeOff aria-hidden="true" />{:else}<Eye aria-hidden="true" />{/if}
            {/snippet}
          </PasswordInputToggle>
        </PasswordInput>
      </Field>
      <Button type="submit" data-variant="solid" disabled={isBusy}>Log in</Button>
      <p role="alert">{error}</p>
    </form>
  </main>
</Layout>

<style>
  main {
    position: relative;
    display: grid;
    place-items: center;
    min-height: 100dvh;
    padding: var(--space-4);
  }
  form {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    width: min(100%, 340px);
    padding: var(--space-6) var(--space-6) 28px;
    border-radius: var(--radius-surface);
    background: var(--surface-1);
    box-shadow: var(--shadow-3);
  }
  h1 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-lg);
    font-weight: 600;
  }
  h1 span {
    display: flex;
    width: 28px;
  }
  /* In the space there is anyway, so nothing moves when it comes. */
  p {
    position: absolute;
    bottom: 4px;
    color: var(--danger);
    font-size: var(--text-sm);
  }
</style>
