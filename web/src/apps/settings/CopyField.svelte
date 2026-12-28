<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { Field, FieldLabel } from "@ui-sdk/svelte/field";
  import { Input } from "@ui-sdk/svelte/input";

  let { label, value }: { label: string; value: string } = $props();

  let isCopied = $state(false);
  let line = $state<HTMLElement>();

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Browsers only have it on safe addresses. This one works on all.
      line?.querySelector("input")?.select();
      if (!document.execCommand("copy")) return;
    }
    isCopied = true;
    setTimeout(() => (isCopied = false), 2000);
  }
</script>

<Field>
  <FieldLabel>{label}</FieldLabel>
  <div bind:this={line}>
    <Input readonly {value} />
    <Button onclick={copy}>{isCopied ? "Copied" : "Copy"}</Button>
  </div>
</Field>

<style>
  div {
    display: flex;
    gap: var(--space-2);
  }
  div > :global(:first-child) {
    flex: 1;
    min-width: 0;
    font-family: var(--mono);
  }
  div > :global(button) {
    width: 76px;
  }
</style>
