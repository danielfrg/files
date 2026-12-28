<script lang="ts">
  import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/svelte/tabs";
  import { untrack } from "svelte";
  import type { AppProps } from "../../desktop/apps";
  import Password from "./Password.svelte";
  import Tokens from "./Tokens.svelte";
  import Users from "./Users.svelte";

  let { user, data, update, setTitle }: AppProps = $props();

  const isAdmin = $derived(user.role === "admin");
  const tab = $derived(data === "password" || (data === "users" && isAdmin) ? data : "tokens");

  $effect(() => untrack(() => setTitle("Settings")));
</script>

<Tabs class="settings" value={tab} onValueChange={(next) => update(next)}>
  <TabsList aria-label="Settings">
    <TabsTab value="tokens" data-window-focus={tab === "tokens" ? "" : undefined}>Tokens</TabsTab>
    {#if isAdmin}<TabsTab value="users" data-window-focus={tab === "users" ? "" : undefined}>Users</TabsTab>{/if}
    <TabsTab value="password" data-window-focus={tab === "password" ? "" : undefined}>Password</TabsTab>
  </TabsList>
  <TabsPanel value="tokens"><Tokens {user} /></TabsPanel>
  {#if isAdmin}<TabsPanel value="users"><Users {user} /></TabsPanel>{/if}
  <TabsPanel value="password"><Password /></TabsPanel>
</Tabs>

<style>
  :global([data-slot="tabs"].settings) {
    width: 100%;
    max-width: none;
    display: flex;
    flex-direction: column;
    height: 100%;
    container: settings / inline-size;
  }
  :global(.settings > [data-slot="tabs-list"]) {
    flex: none;
    margin: 3px var(--space-4) 0;
  }
  :global(.settings > [data-slot="tabs-panel"]) {
    flex: 1;
    min-height: 0;
    max-width: none;
    width: 100%;
    overflow-y: auto;
    padding: var(--space-4);
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }
  /* What the pages have in common. */
  :global(.settings form) {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    max-width: 440px;
  }
  :global(.settings :is([data-slot="field"], [data-slot="input"], [data-slot="password-input"])) {
    max-width: none;
    width: 100%;
  }
  :global(.settings h2) {
    font-size: var(--text-md);
    font-weight: 600;
  }
  :global(.settings .actions) {
    display: flex;
    gap: var(--space-2);
  }
  :global(.settings .wrong) {
    color: var(--danger);
    font-size: var(--text-sm);
  }
  :global(.settings .top) {
    display: flex;
    justify-content: flex-end;
    padding-bottom: var(--space-3);
  }
  :global(.settings .rows) {
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--line-faint);
    list-style: none;
  }
  :global(.settings .rows > li) {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 60px;
    padding-block: var(--space-2);
    border-bottom: 1px solid var(--line-faint);
  }
  :global(.settings .texts) {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    font-size: var(--text-sm);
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
