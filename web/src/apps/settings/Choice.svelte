<script lang="ts">
  import { ChevronDown } from "@lucide/svelte";
  import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ui-sdk/svelte/select";

  type Props = { items: { value: string; label: string }[]; value: string; label?: string; onchange: (value: string) => void };


  let { items, value, label, onchange }: Props = $props();
</script>

<Select {items} {value} onValueChange={(next) => next !== null && onchange(next)}>
  <SelectTrigger aria-label={label}><SelectValue /><ChevronDown aria-hidden="true" /></SelectTrigger>
  <SelectContent>
    {#each items as item (item.value)}<SelectItem value={item.value}>{item.label}</SelectItem>{/each}
  </SelectContent>
</Select>
