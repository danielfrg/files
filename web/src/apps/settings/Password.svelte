<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { toast } from "@ui-sdk/svelte/toast";
  import { changePassword } from "../../lib/api";
  import PasswordField from "./PasswordField.svelte";

  let current = $state("");
  let password = $state("");
  let error = $state("");
  let isBusy = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    isBusy = true;
    error = "";
    try {
      await changePassword(current, password);
      current = password = "";
      toast("Password changed");
    } catch (problem) {
      error = (problem as Error).message;
    }
    isBusy = false;
  }
</script>

<form onsubmit={submit}>
  <div class="top"><h2>Password</h2></div>
  <PasswordField label="Current password" autocomplete="current-password" bind:value={current} required />
  <PasswordField label="New password" autocomplete="new-password" bind:value={password} required />
  <p>Your other sessions and all your tokens end.</p>
  {#if error}<p class="wrong" role="alert">{error}</p>{/if}
  <div class="actions"><Button type="submit" data-variant="solid" disabled={isBusy}>Change password</Button></div>
</form>

<style>
  p:not(.wrong) {
    color: var(--muted);
    font-size: var(--text-sm);
  }
</style>
