<script lang="ts">
  import { MenuContextTrigger } from "@ui-sdk/svelte/menu";
  import type { Snippet } from "svelte";

  type Props = { disabled: boolean; oncontextmenu: (event: Event) => void; children: Snippet };

  let { disabled, oncontextmenu, children: contents }: Props = $props();
</script>

<!-- Where a right click opens the menu: all of what a window shows. -->
<MenuContextTrigger class="menu-area" {disabled} {oncontextmenu}>{@render contents()}</MenuContextTrigger>

<style>
  :global([data-slot="menu-context-trigger"].menu-area) {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
</style>
