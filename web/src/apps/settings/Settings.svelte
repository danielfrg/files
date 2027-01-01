<script lang="ts">
  import { FileText, KeyRound, Lock, Monitor, Palette, Search, Users as UsersIcon } from "@lucide/svelte";
  import { untrack } from "svelte";
  import { SlidingIndicator } from "../../design-system/custom/sliding-indicator";
  import type { AppProps } from "../../desktop/apps";
  import Appearance from "./Appearance.svelte";
  import Desktop from "./Desktop.svelte";
  import Logs from "./Logs.svelte";
  import Password from "./Password.svelte";
  import Tokens from "./Tokens.svelte";
  import Users from "./Users.svelte";

  let { user, data, update, setTitle }: AppProps = $props();

  type SectionId = "appearance" | "desktop" | "users" | "logs" | "tokens" | "password";
  type NavItem = { id: SectionId; name: string; keywords: string; icon: typeof Palette };
  type NavGroup = { label: string; items: NavItem[] };

  let query = $state("");

  const groups = $derived.by<NavGroup[]>(() => {
    const list: NavGroup[] = [
      {
        label: "Preferences",
        items: [
          { id: "appearance", name: "Appearance", keywords: "theme dark light system color scheme", icon: Palette },
          { id: "desktop", name: "Desktop", keywords: "folders icons home shortcuts", icon: Monitor },
        ],
      },
    ];
    if (user.role === "admin") {
      list.push({
        label: "Administration",
        items: [
          { id: "users", name: "Users", keywords: "accounts roles permissions members admin", icon: UsersIcon },
          { id: "logs", name: "Logs", keywords: "events audit errors console stream", icon: FileText },
        ],
      });
    }
    list.push({
      label: "Access",
      items: [
        { id: "tokens", name: "Access tokens", keywords: "api key mcp agent auth", icon: KeyRound },
        { id: "password", name: "Password", keywords: "security credentials login", icon: Lock },
      ],
    });
    return list;
  });

  const allIds = $derived(groups.flatMap((g) => g.items.map((i) => i.id)));
  const open = $derived<SectionId>(allIds.includes(data as SectionId) ? (data as SectionId) : "appearance");

  const filteredGroups = $derived.by(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return groups;
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.name.toLowerCase().includes(needle) ||
            item.keywords.includes(needle) ||
            group.label.toLowerCase().includes(needle),
        ),
      }))
      .filter((group) => group.items.length > 0);
  });

  $effect(() => untrack(() => setTitle("Settings")));
</script>

<div class="settings">
  <div class="settings-layout">
    <aside class="settings-inner-nav" aria-label="Settings navigation">
      <div class="settings-nav-shell">
        <label class="settings-search">
          <Search size={14} aria-hidden="true" />
          <input type="search" placeholder="Search" autocomplete="off" bind:value={query} />
        </label>

        <nav class="ds-nav settings-nav" aria-label="Settings">
          <SlidingIndicator axis="y" variant="pill" key={open} />
          {#if filteredGroups.length === 0}
            <p class="settings-nav-empty">No matching settings.</p>
          {:else}
            {#each filteredGroups as group (group.label)}
              <div class="settings-nav-group">
                <div class="settings-nav-heading">{group.label}</div>
                <ul>
                  {#each group.items as item (item.id)}
                    <li>
                      <button
                        type="button"
                        class="ds-nav-item"
                        aria-current={open === item.id ? "page" : undefined}
                        data-window-focus={open === item.id ? "" : undefined}
                        onclick={() => update(item.id)}
                      >
                        <item.icon size={15} aria-hidden="true" />
                        <span class="ds-nav-label">{item.name}</span>
                      </button>
                    </li>
                  {/each}
                </ul>
              </div>
            {/each}
          {/if}
        </nav>
      </div>
    </aside>

    <div class="settings-inner-content">
      {#if open === "appearance"}
        <Appearance />
      {:else if open === "desktop"}
        <Desktop />
      {:else if open === "users" && user.role === "admin"}
        <Users {user} />
      {:else if open === "logs" && user.role === "admin"}
        <Logs />
      {:else if open === "tokens"}
        <Tokens {user} />
      {:else if open === "password"}
        <Password />
      {/if}
    </div>
  </div>
</div>

<style>
  .settings {
    width: 100%;
    height: 100%;
    overflow-y: auto;
    border-top: 1px solid var(--line-faint);
    background: var(--panel, var(--surface-1));
    scrollbar-width: thin;
    scrollbar-color: color-mix(in oklab, var(--muted) 35%, transparent) transparent;
    container: settings / inline-size;
  }

  .settings-layout {
    display: grid;
    grid-template-columns: 204px minmax(0, 1fr);
    gap: 36px;
    align-items: start;
    width: min(100%, 920px);
    margin-inline: auto;
    padding: 28px 28px 48px;
  }

  .settings-inner-nav {
    position: sticky;
    top: 28px;
  }

  .settings-nav-shell {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .settings-search {
    display: flex;
    align-items: center;
    gap: 7px;
    height: 32px;
    padding: 0 10px;
    border: 1px solid var(--line-faint);
    border-radius: var(--radius-control);
    background: var(--surface-1);
    color: var(--muted);
  }

  .settings-search:focus-within {
    border-color: var(--edge-hover);
  }

  .settings-search input[type="search"] {
    flex: 1;
    width: 100%;
    min-width: 0;
    height: auto;
    min-height: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    outline: 0;
    box-shadow: none;
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: var(--text-sm);
  }

  .settings-search input::placeholder {
    color: var(--muted);
  }

  .settings-nav-group + .settings-nav-group {
    margin-top: 14px;
  }

  .settings-nav-heading {
    padding: 4px 8px;
    color: var(--muted);
    font-size: 11px;
    font-weight: 500;
  }

  .settings-nav ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .settings-nav-empty {
    margin: 12px 8px;
    color: var(--muted);
    font-size: var(--text-xs);
  }

  .settings-inner-content {
    min-width: 0;
  }

  @container settings (max-width: 640px) {
    .settings-layout {
      grid-template-columns: minmax(0, 1fr);
      gap: 20px;
      padding: 16px 16px 32px;
    }

    .settings-inner-nav {
      position: static;
    }
  }

  /* Shared sub-page styles preserved for Desktop, Users, Logs, Tokens, Password */
  :global(.settings form) {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    max-width: 520px;
  }
  :global(.settings :is([data-slot="field"], [data-slot="input"], [data-slot="password-input"])) {
    max-width: none;
    width: 100%;
  }
  :global(.settings h2) {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.02em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :global(.settings .top) {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--size);
    margin-bottom: var(--space-3);
  }
  :global(.settings .top > .small) {
    margin-inline-start: -8px;
  }
  :global(.settings form > .top) {
    margin-bottom: 0;
  }
  :global(.settings .actions) {
    display: flex;
    gap: var(--space-2);
  }
  :global(.settings .wrong) {
    color: var(--danger);
    font-size: var(--text-sm);
  }
  :global(.settings .small) {
    flex: none;
    width: var(--size-sm);
    height: var(--size-sm);
    padding: 0;
  }
  :global(.settings .small:not(:hover, :disabled)) {
    color: var(--muted);
  }
  :global(.settings .box) {
    margin-top: 0;
    margin-inline: 0;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--line-faint);
    border-radius: var(--radius-surface);
    background: var(--surface-2);
    list-style: none;
  }
  :global(.settings .box > li) {
    display: flex;
    align-items: center;
    gap: var(--space-1) 10px;
    min-height: 46px;
    padding-inline: var(--space-3) var(--space-2);
    font-size: var(--text-sm);
  }
  :global(.settings .box > li + li) {
    border-top: 1px solid var(--line-faint);
  }
  :global(.settings .box > li > span) {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :global(.settings .texts) {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    padding-block: 10px;
    line-height: 1.5;
  }
  :global(.settings .texts > :first-child) {
    font-weight: 500;
  }
  :global(.settings .texts > :not(:first-child)) {
    color: var(--muted);
  }
  :global(.settings .texts > *) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :global(.settings .message) {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-6);
    color: var(--muted);
  }
</style>
