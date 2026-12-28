<script lang="ts">
  let { size = "100%" }: { size?: string } = $props();
</script>

<svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
  <g fill="light-dark(#5f6878, #a3adbd)">
    {#each [0, 45, 90, 135] as angle (angle)}
      <rect x="19.5" y="4" width="9" height="40" rx="3" transform={`rotate(${angle} 24 24)`} />
    {/each}
    <circle cx="24" cy="24" r="15" />
  </g>
  <circle cx="24" cy="24" r="6.5" fill="light-dark(#e6e9ee, #2a303a)" />
</svg>
