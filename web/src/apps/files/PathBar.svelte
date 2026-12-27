<script lang="ts">
  import { ChevronRight } from "@lucide/svelte";
  import { Input } from "@ui-sdk/svelte/input";
  import { parts } from "./history";

  type Props = {
    path: string;
    onvisit: (path: string) => void;
    /** The text field is gone, and had the keyboard. */
    onclose: () => void;
  };

  let { path, onvisit, onclose }: Props = $props();

  let isTyping = $state(false);
  let field = $state<HTMLElement>();

  $effect(() => {
    const input = field?.querySelector("input");
    input?.focus();
    input?.select();
  });

  function close() {
    if (!isTyping) return;
    isTyping = false;
    onclose();
  }

  function visit(event: SubmitEvent) {
    event.preventDefault();
    const typed = String(new FormData(event.currentTarget as HTMLFormElement).get("path"));
    close();
    onvisit(`/${typed.split("/").filter(Boolean).join("/")}`);
  }
</script>

{#if isTyping}
  <form bind:this={field} onsubmit={visit} onfocusout={close}>
    <Input
      name="path"
      aria-label="Path"
      defaultValue={path}
      autocomplete="off"
      autocapitalize="none"
      spellcheck={false}
      onkeydown={(event: KeyboardEvent) => {
        if (event.key === "Escape") close();
      }}
    />
  </form>
{:else}
  <nav aria-label="Path">
    {#each parts(path) as part, i (part.path)}
      {#if i > 0}<ChevronRight aria-hidden="true" />{/if}
      <button
        type="button"
        class="part"
        aria-current={part.path === path ? "page" : undefined}
        title={part.name}
        onclick={() => onvisit(part.path)}>{part.name}</button
      >
    {/each}
    <button type="button" class="rest" aria-label="Type a path" onclick={() => (isTyping = true)}></button>
  </nav>
{/if}

<style>
  nav,
  form {
    display: flex;
    flex: 1;
    align-items: center;
    min-width: 0;
    height: var(--size-sm);
  }
  form :global([data-slot="input"]) {
    width: 100%;
    height: var(--size-sm);
  }
  nav {
    padding-inline: 2px;
    border-radius: var(--radius-control);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  nav :global(svg) {
    flex: none;
    width: 14px;
    height: 14px;
    color: var(--muted);
  }
  button {
    height: 26px;
    border: 0;
    background: none;
    box-shadow: none;
    color: var(--ink);
    font: inherit;
    font-size: var(--text-sm);
  }
  .part {
    display: block;
    flex: 0 1 auto;
    min-width: 24px;
    padding-inline: 6px;
    overflow: hidden;
    border-radius: var(--radius-row);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .part[aria-current] {
    flex-shrink: 0.2;
    font-weight: 500;
  }
  .part:hover {
    background: color-mix(in oklab, var(--ink) 6%, transparent);
  }
  .rest {
    flex: 1 0 24px;
    padding: 0;
    cursor: text;
  }
</style>
