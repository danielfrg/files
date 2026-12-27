<script lang="ts">
  let { size = "100%" }: { size?: string } = $props();
</script>

<svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
  <path fill="light-dark(#8a93a3, #7d8798)" d="M10 14h28l-2.2 25.4a4 4 0 0 1-4 3.6H16.2a4 4 0 0 1-4-3.6z" />
  <path fill="light-dark(#5f6878, #a3adbd)" d="M19 5h10a2 2 0 0 1 2 2v2h8a2 2 0 0 1 2 2v3H7v-3a2 2 0 0 1 2-2h8V7a2 2 0 0 1 2-2z" />
  <path stroke="light-dark(#e6e9ee, #2a303a)" stroke-width="2.5" stroke-linecap="round" d="M19.5 21l.8 14M28.5 21l-.8 14" />
</svg>
