<script lang="ts">
  let { size = "100%" }: { size?: string } = $props();
</script>

<svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
  <path
    fill="light-dark(#2f62d6, #4a7ae6)"
    d="M4 12a4 4 0 0 1 4-4h10.3a4 4 0 0 1 2.9 1.2l2.6 2.8H40a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"
  />
  <path fill="light-dark(#6c95ee, #86a9f4)" d="M4 19h40v17a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" />
</svg>
