<script lang="ts">
  import { FolderOpen, Monitor, MonitorX } from "@lucide/svelte";
  import { Menu, MenuContent, MenuItem } from "@ui-sdk/svelte/menu";
  import { nameOf } from "../apps/files/history";
  import MenuArea from "../apps/files/MenuArea.svelte";
  import Icon from "../icons/Icon.svelte";
  import { desktop } from "./desktop.svelte";
  import { dragOver, drop } from "./dragging";

  type Props = {
    onopen: (path: string) => void;
    ontrash: () => void;
    /** To choose what is here. */
    onchoose: () => void;
  };

  let { onopen, ontrash, onchoose }: Props = $props();

  /** The folder that the menu is for. */
  let aimed = $state<string>();
  /** The folder that what is dragged would go to. */
  let dropAt = $state<string>();

  /** Many people click twice on a desktop: that opens one window too. */
  const isFirst = (event: MouseEvent) => event.detail < 2;

  function act(value: string) {
    if (value === "choose") onchoose();
    else if (value === "open" && aimed) onopen(aimed);
    else if (value === "remove" && aimed) desktop.remove(aimed);
  }
</script>

<Menu onAction={act}>
  <MenuArea disabled={false} oncontextmenu={(event) => (aimed = (event.target as Element).closest<HTMLElement>("[data-folder]")?.dataset.folder)}>
    <ul>
      {#each desktop.folders as path (path)}
        <li>
          <button
            type="button"
            title={path}
            data-folder={path}
            class={{ target: dropAt === path }}
            onclick={(event) => isFirst(event) && onopen(path)}
            ondragover={(event) => (dropAt = dragOver(event, path) ? path : undefined)}
            ondragleave={() => (dropAt = undefined)}
            ondrop={(event) => {
              dropAt = undefined;
              void drop(event, path);
            }}
          >
            <Icon shape="folder" />
            <span>{nameOf(path)}</span>
          </button>
        </li>
      {/each}
      <li>
        <button type="button" onclick={(event) => isFirst(event) && ontrash()}><Icon shape="trash" /><span>Trash</span></button>
      </li>
    </ul>
  </MenuArea>
  <MenuContent>
    {#if aimed}
      <MenuItem value="open"><FolderOpen aria-hidden="true" />Open</MenuItem>
      <MenuItem value="remove"><MonitorX aria-hidden="true" />Remove from desktop</MenuItem>
    {:else}
      <MenuItem value="choose"><Monitor aria-hidden="true" />Choose folders</MenuItem>
    {/if}
  </MenuContent>
</Menu>

<style>
  ul {
    display: flex;
    flex-flow: column wrap;
    flex: 1;
    align-content: flex-start;
    gap: var(--space-1);
    min-height: 0;
    margin: 0;
    padding: var(--space-2) var(--space-3);
    overflow-x: auto;
    list-style: none;
    scrollbar-width: none;
  }
  button {
    --icon-size: 60px;

    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    gap: 2px;
    width: 100px;
    height: 100px;
    padding: 6px var(--space-1);
    border: 0;
    border-radius: var(--radius-surface);
    background: none;
    box-shadow: none;
    color: var(--ink);
    font: inherit;
    font-size: var(--text-sm);
  }
  button > :global(*) {
    pointer-events: none;
  }
  button:hover {
    background: color-mix(in oklab, var(--ink) 6%, transparent);
  }
  button.target {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @media (max-width: 699px) {
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
      align-content: start;
      justify-items: center;
      overflow: hidden auto;
    }
  }
</style>
