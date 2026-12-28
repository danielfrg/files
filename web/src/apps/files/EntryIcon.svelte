<script lang="ts">
  import Icon from "../../icons/Icon.svelte";
  import type { FileType } from "../../lib/format";

  let { type }: { type: FileType } = $props();
</script>

<Icon shape={type} />
