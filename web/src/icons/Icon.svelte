<script lang="ts">
  import { type Shape, shapes } from "./phosphor";

  let { shape }: { shape: Shape } = $props();
</script>

<svg class={shape} viewBox="0 0 256 256" aria-hidden="true"><path d={shapes[shape]} /></svg>

<style>
  svg {
    flex: none;
    width: var(--icon-size, 18px);
    height: var(--icon-size, 18px);
    fill: light-dark(#5f6878, #a3adbd);
  }
  .folder {
    fill: light-dark(#2f62d6, #86a9f4);
  }
  .image {
    fill: light-dark(#0f766e, #5cc4b8);
  }
  .video {
    fill: light-dark(#7c3aed, #b096f5);
  }
  .audio {
    fill: light-dark(#be185d, #ee86b2);
  }
  .archive {
    fill: light-dark(#a16207, #dcb253);
  }
  .code {
    fill: light-dark(#334155, #aab6c8);
  }
  .text {
    fill: light-dark(#1d4fc5, #86a9f4);
  }
</style>
