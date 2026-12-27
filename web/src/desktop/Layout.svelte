<script lang="ts">
  import { Preferences } from "@ui-sdk/svelte/preferences";
  import type { Snippet } from "svelte";
  import { colorScheme } from "../design-system/custom/theme-toggle";

  let { children }: { children: Snippet } = $props();
</script>

<Preferences preferences={[colorScheme]}>
  {@render children()}
</Preferences>
