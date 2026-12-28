<script lang="ts">
  let { size = "100%" }: { size?: string } = $props();
</script>

<svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
  <rect x="5" y="7" width="38" height="34" rx="6" fill="light-dark(#3f8f7a, #3a8370)" />
  <path fill="none" stroke="light-dark(#eef7f4, #e3f1ed)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M13 19h21m-6-6 6 6-6 6M35 30H14m6-6-6 6 6 6" />
</svg>
