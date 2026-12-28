<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { untrack } from "svelte";
  import type { AppProps } from "../../desktop/apps";
  import { download } from "../../desktop/download";
  import { contentsUrl, readStart } from "../../lib/api";
  import { listen } from "../../lib/changes";
  import { nameOf, renamed } from "../files/history";
  import { asPlain, viewOf } from "./view";

  /** The most of a text that is shown. */
  const MOST_TEXT = 1_000_000;

  let { data, active, update, setTitle }: AppProps = $props();

  const path = $derived(typeof data === "string" ? data : "");
  const name = $derived(nameOf(path));
  const kind = $derived(viewOf(name));
  /** Stays the same when the file gets another name: a film goes on. */
  let url = $state(untrack(() => contentsUrl(path)));
  let problem = $state<string>();
  let text = $state.raw<{ plain: string; isPart: boolean }>();

  $effect(() => {
    void name;
    untrack(() => setTitle(name));
  });
  $effect(() =>
    listen(({ moved }) => {
      if (moved && renamed(path, moved.from, moved.to) !== path) update(renamed(path, moved.from, moved.to));
    }),
  );

  function load() {
    problem = undefined;
    url = contentsUrl(path);
    if (kind !== "text") return undefined;
    const stop = new AbortController();
    readStart(path, MOST_TEXT, stop.signal).then(
      ({ bytes, isPart }) => {
        const plain = asPlain(bytes, isPart);
        if (plain === undefined) problem = "This file can't be shown here";
        else text = { plain, isPart };
      },
      (error) => {
        if (!stop.signal.aborted) problem = error instanceof Error ? error.message : String(error);
      },
    );
    return () => stop.abort();
  }
  $effect(() => untrack(load));

  /** The element doesn't say why. The server does. */
  async function explain() {
    problem = await readStart(path, 1, new AbortController().signal).then(
      () => "This file can't be shown here",
      (error: Error) => error.message,
    );
  }
</script>

<div class="viewer" tabindex="-1" data-window-focus>
  {#if problem || !kind}
    <div class="message">
      <p>{problem ?? "This file can't be shown here"}</p>
      <Button onclick={() => download([path])}>Download</Button>
    </div>
  {:else if kind === "image"}
    <img src={url} alt={name} draggable="false" onerror={explain} />
  {:else if kind === "video"}
    <!-- svelte-ignore a11y_media_has_caption -->
    <video src={url} controls playsinline onerror={explain}></video>
  {:else if kind === "audio"}
    <audio src={url} controls onerror={explain}></audio>
  {:else if kind === "pdf"}
    <!-- What is pressed in it can't be seen from here, so the first press only brings the window to the top. -->
    <iframe src={url} title={name} class={{ behind: !active }}></iframe>
  {:else if text}
    <pre>{text.plain}</pre>
    {#if text.isPart}
      <footer>
        <span>This is only the start of the file</span>
        <Button onclick={() => download([path])}>Download</Button>
      </footer>
    {/if}
  {/if}
</div>

<style>
  .viewer {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    outline: none;
  }
  img,
  video {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  img {
    object-fit: scale-down;
  }
  audio {
    width: min(480px, calc(100% - 2 * var(--space-6)));
  }
  iframe {
    width: 100%;
    height: 100%;
    border: 0;
  }
  .behind {
    pointer-events: none;
  }
  pre {
    flex: 1;
    align-self: stretch;
    min-height: 0;
    margin: 0;
    padding: var(--space-3) var(--space-4);
    overflow: auto;
    font-family: ui-monospace, Menlo, Consolas, monospace;
    font-size: var(--text-sm);
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: text;
    -webkit-user-select: text;
    scrollbar-color: var(--line) transparent;
    scrollbar-width: thin;
  }
  footer {
    display: flex;
    flex: none;
    align-items: center;
    align-self: stretch;
    justify-content: space-between;
    padding: var(--space-2) var(--space-4);
    border-top: 1px solid var(--line-faint);
    color: var(--muted);
    font-size: var(--text-sm);
  }
  .message {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-6);
    color: var(--muted);
    text-align: center;
  }
</style>
