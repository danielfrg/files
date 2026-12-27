<script lang="ts">
  import { onMount } from "svelte";
  import { on } from "svelte/events";

  type Props = {
    name: string;
    label: string;
    /** Gets the name. Returns why it can't be used, or nothing when it is done. */
    onsave: (name: string) => Promise<string | undefined>;
    /** Nothing changes. */
    oncancel: () => void;
  };

  let { name, label, onsave, oncancel }: Props = $props();

  const id = $props.id();
  let input: HTMLInputElement;
  let problem = $state<string>();
  /** The name that was refused. */
  let refused = "";
  let isBusy = false;
  /** What was in the field at first. Fields change some names, like those with a line break. */
  let original = "";

  onMount(() => {
    input.value = name;
    original = input.value;
    input.focus();
    // Without the extension, which mostly stays.
    const dot = name.lastIndexOf(".");
    input.setSelectionRange(0, dot > 0 ? dot : name.length);
    // The menu of the list isn't for text.
    return on(input, "contextmenu", (event) => event.stopPropagation());
  });

  async function save() {
    const next = input.value.trim();
    if (isBusy) return;
    if (!next || input.value === original) return oncancel();
    isBusy = true;
    problem = await onsave(next);
    refused = problem ? next : "";
    isBusy = false;
  }

  function leave() {
    // Going to another program isn't leaving.
    if (!document.hasFocus() || isBusy) return;
    if (problem && input.value.trim() === refused) oncancel();
    else void save();
  }

  function key(event: KeyboardEvent) {
    event.stopPropagation();
    // Enter also ends writing some letters, like Japanese ones.
    if (event.isComposing) return;
    if (event.key === "Enter") void save();
    else if (event.key === "Escape") oncancel();
    else return;
    event.preventDefault();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<span class="field" onclick={(event) => event.stopPropagation()} ondblclick={(event) => event.stopPropagation()}>
  <input
    bind:this={input}
    type="text"
    aria-label={label}
    aria-invalid={problem ? "true" : undefined}
    aria-describedby={problem ? id : undefined}
    autocomplete="off"
    autocapitalize="none"
    spellcheck="false"
    onkeydown={key}
    onblur={leave}
  />
  {#if problem}<span {id} class="problem" role="alert">{problem}</span>{/if}
</span>

<style>
  .field {
    position: relative;
    flex: 1;
    min-width: 0;
    width: 100%;
  }
  input {
    width: 100%;
    height: 24px;
    padding: 0 5px;
    border: 0;
    border-radius: var(--radius-xs);
    background: var(--surface-1);
    box-shadow: 0 0 0 1px var(--accent);
    color: var(--ink);
    font: inherit;
    outline: none;
    user-select: text;
    -webkit-user-select: text;
  }
  .problem {
    position: absolute;
    z-index: 1;
    top: calc(100% + 4px);
    left: 0;
    padding: 4px var(--space-2);
    border-radius: var(--radius-row);
    background: var(--ink);
    color: var(--surface-1);
    font-size: var(--text-xs);
    white-space: normal;
  }
  @media (pointer: coarse) {
    input {
      height: 34px;
      /* Smaller text makes phones zoom in. */
      font-size: 16px;
    }
  }
</style>
