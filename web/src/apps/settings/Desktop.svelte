<script lang="ts">
  import { ArrowDown, ArrowUp, X } from "@lucide/svelte";
  import { Button } from "@ui-sdk/svelte/button";
  import { desktop } from "../../desktop/desktop.svelte";
  import { shift } from "../../desktop/places";
  import Icon from "../../icons/Icon.svelte";
  import { nameOf, parent } from "../files/history";
  import AddFolder from "./AddFolder.svelte";
</script>

<div class="top"><h2>Folders on the desktop</h2></div>
{#if desktop.folders.length > 0}
  <ul class="box">
    {#each desktop.folders as path, i (path)}
      <li>
        <Icon shape="folder" />
        <span class="name">{nameOf(path)}</span>
        {#if parent(path) !== "/"}<span class="path" title={path}>{parent(path)}</span>{/if}
        <Button
          data-variant="ghost"
          class="small"
          aria-label={`Move ${nameOf(path)} up`}
          title="Move up"
          disabled={i === 0}
          onclick={() => desktop.set(shift(desktop.folders, i, -1))}><ArrowUp aria-hidden="true" /></Button
        >
        <Button
          data-variant="ghost"
          class="small"
          aria-label={`Move ${nameOf(path)} down`}
          title="Move down"
          disabled={i === desktop.folders.length - 1}
          onclick={() => desktop.set(shift(desktop.folders, i, 1))}><ArrowDown aria-hidden="true" /></Button
        >
        <Button data-variant="ghost" class="small" aria-label={`Remove ${nameOf(path)}`} title="Remove" onclick={() => desktop.remove(path)}
          ><X aria-hidden="true" /></Button
        >
      </li>
    {/each}
  </ul>
{/if}
<AddFolder onadd={(path) => desktop.add(path)} />

<style>
  ul {
    margin-bottom: var(--space-2);
  }
  li > .path {
    color: var(--muted);
  }
</style>
