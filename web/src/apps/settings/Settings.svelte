<script lang="ts">
  import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/svelte/tabs";
  import { untrack } from "svelte";
  import type { AppProps } from "../../desktop/apps";
  import Icon from "../../icons/Icon.svelte";
  import type { Shape } from "../../icons/phosphor";
  import Desktop from "./Desktop.svelte";
  import Logs from "./Logs.svelte";
  import Password from "./Password.svelte";
  import Tokens from "./Tokens.svelte";
  import Users from "./Users.svelte";

  let { user, data, update, setTitle }: AppProps = $props();

  type Tab = { id: string; name: string; icon: Shape };

  const tabs = $derived<Tab[]>([
    { id: "desktop", name: "Desktop", icon: "desktop" },
    ...(user.role === "admin"
      ? [
          { id: "users", name: "Users", icon: "users" } as const,
          { id: "logs", name: "Logs", icon: "text" } as const,
        ]
      : []),
    { id: "tokens", name: "Tokens", icon: "key" },
    { id: "password", name: "Password", icon: "lock" },
  ]);
  const open = $derived(tabs.find(({ id }) => id === data)?.id ?? "desktop");

  $effect(() => untrack(() => setTitle("Settings")));
</script>

<Tabs class="settings" orientation="vertical" value={open} onValueChange={(next) => update(next)}>
  <TabsList aria-label="Settings">
    {#each tabs as { id, name, icon } (id)}
      <TabsTab value={id} title={name} data-window-focus={open === id ? "" : undefined}><Icon shape={icon} />{name}</TabsTab>
    {/each}
  </TabsList>
  <TabsPanel value="desktop"><Desktop /></TabsPanel>
  {#if user.role === "admin"}
    <TabsPanel value="users"><Users {user} /></TabsPanel>
    <TabsPanel value="logs"><Logs /></TabsPanel>
  {/if}
  <TabsPanel value="tokens"><Tokens {user} /></TabsPanel>
  <TabsPanel value="password"><Password /></TabsPanel>
</Tabs>

<style>
  :global([data-slot="tabs"].settings) {
    display: flex;
    align-items: stretch;
    gap: 0;
    width: 100%;
    max-width: none;
    height: 100%;
    border-top: 1px solid var(--line-faint);
    container: settings / inline-size;
  }
  :global(.settings > [data-slot="tabs-list"]) {
    align-self: stretch;
    width: 180px;
    margin: 0;
    padding: var(--space-2);
    border-inline-end: 1px solid var(--line-faint);
    background: var(--side);
  }
  :global(.settings > [data-slot="tabs-list"] > [data-slot="tabs-tab"]) {
    gap: 10px;
    color: var(--ink);
    font-size: var(--text-sm);
    font-weight: 400;
  }
  :global(.settings > [data-slot="tabs-list"] > [data-slot="tabs-tab"][data-selected]) {
    background: color-mix(in oklab, var(--ink) 9%, transparent);
    box-shadow: none;
    font-weight: 500;
  }
  :global(.settings > [data-slot="tabs-panel"]) {
    flex: 1;
    max-width: none;
    min-height: 0;
    padding: var(--space-4) var(--space-6) var(--space-6);
    overflow-y: auto;
    border: 0;
    border-radius: 0;
    background: none;
    box-shadow: none;
    scrollbar-color: var(--line) transparent;
    scrollbar-width: thin;
  }
  @container settings (max-width: 600px) {
    :global(.settings > [data-slot="tabs-list"]) {
      width: 52px;
    }
    :global(.settings > [data-slot="tabs-list"] > [data-slot="tabs-tab"]) {
      width: 36px;
      padding: 0 9px;
      overflow: hidden;
      font-size: 0;
    }
    :global(.settings > [data-slot="tabs-panel"]) {
      padding: var(--space-3) var(--space-4) var(--space-4);
    }
  }
  /* What the pages have in common. */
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
    font-size: var(--text-lg);
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* The name of the page, and what can be done there. */
  :global(.settings .top) {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--size);
    margin-bottom: var(--space-3);
  }
  /* The arrow is above what is below it. */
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
