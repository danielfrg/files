<script lang="ts">
  import { File, FileArchive, FileCode, FileImage, FileMusic, FilePlay, FileSymlink, FileText } from "@lucide/svelte";
  import type { FileType } from "../../lib/format";
  import FilesIcon from "./FilesIcon.svelte";

  let { type }: { type: FileType } = $props();

  const icons = {
    link: FileSymlink,
    file: File,
    image: FileImage,
    video: FilePlay,
    audio: FileMusic,
    archive: FileArchive,
    code: FileCode,
    text: FileText,
  };
  const Icon = $derived(type === "folder" ? FilesIcon : icons[type]);
</script>

<span class={type}><Icon aria-hidden="true" /></span>

<style>
  span {
    display: flex;
    flex: none;
    width: var(--icon-size, 18px);
    height: var(--icon-size, 18px);
    color: var(--muted);
  }
  span :global(svg) {
    width: 100%;
    height: 100%;
    stroke-width: var(--icon-stroke, 1.75);
  }
  .image {
    color: light-dark(#0f766e, #5cc4b8);
  }
  .video {
    color: light-dark(#7c3aed, #b096f5);
  }
  .audio {
    color: light-dark(#be185d, #ee86b2);
  }
  .archive {
    color: light-dark(#a16207, #dcb253);
  }
</style>
