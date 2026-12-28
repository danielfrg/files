<script lang="ts">
  import { Eye, EyeOff } from "@lucide/svelte";
  import { Field, FieldLabel } from "@ui-sdk/svelte/field";
  import { PasswordInput, PasswordInputControl, PasswordInputToggle } from "@ui-sdk/svelte/password-input";

  type Props = { label: string; autocomplete: "current-password" | "new-password"; value: string; required?: boolean };

  let { label, autocomplete, value = $bindable(), required = false }: Props = $props();
</script>

<Field>
  <FieldLabel>{label}</FieldLabel>
  <PasswordInput bind:value>
    <PasswordInputControl {autocomplete} {required} />
    <PasswordInputToggle aria-label="Show password">
      {#snippet children(state)}
        {#if state.visible}<EyeOff aria-hidden="true" />{:else}<Eye aria-hidden="true" />{/if}
      {/snippet}
    </PasswordInputToggle>
  </PasswordInput>
</Field>
