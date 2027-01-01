<script lang="ts">
  import type { ColorSchemeValue } from "@ui-sdk/core";
  import { Check, Monitor, Moon, Sun } from "@lucide/svelte";
  import { usePreference } from "@ui-sdk/svelte/preferences";
  import { colorScheme } from "../../design-system/custom/theme-toggle";

  const scheme = usePreference(colorScheme);
  const current = $derived(scheme.current.value);

  const choices: {
    value: ColorSchemeValue;
    label: string;
    description: string;
    icon: typeof Moon;
    preview: "dark" | "light" | "system";
  }[] = [
    {
      value: "dark",
      label: "Dark",
      description: "Deep slate surfaces with cobalt blue accents.",
      icon: Moon,
      preview: "dark",
    },
    {
      value: "light",
      label: "Light",
      description: "Mineral alabaster canvas with crisp ink contrast.",
      icon: Sun,
      preview: "light",
    },
    {
      value: "system",
      label: "System",
      description: "Automatically matches your operating system setting.",
      icon: Monitor,
      preview: "system",
    },
  ];
</script>

<div class="appearance-col">
  <header class="page-head">
    <h2>Appearance</h2>
    <p>Choose how Files looks across this browser.</p>
  </header>

  <section class="block">
    <h3>Interface theme</h3>
    <div class="theme-grid" role="radiogroup" aria-label="Interface theme">
      {#each choices as option (option.value)}
        <button
          type="button"
          role="radio"
          aria-checked={current === option.value}
          class={["theme-card", { active: current === option.value }]}
          onclick={() => colorScheme.set(option.value)}
        >
          <div class={`theme-preview ${option.preview}`} aria-hidden="true">
            <div class="tp-side"></div>
            <div class="tp-panel">
              <span class="tp-bar"></span>
              <span class="tp-line"></span>
              <span class="tp-line short"></span>
              <span class="tp-accent"></span>
            </div>
          </div>
          <div class="theme-card-foot">
            <option.icon size={15} aria-hidden="true" />
            <div>
              <strong>{option.label}</strong>
              <small>{option.description}</small>
            </div>
            {#if current === option.value}
              <span class="theme-check" aria-hidden="true"><Check size={11} /></span>
            {/if}
          </div>
        </button>
      {/each}
    </div>
  </section>
</div>

<style>
  .appearance-col {
    display: grid;
    gap: 24px;
    width: min(100%, 660px);
  }

  .page-head h2 {
    margin: 0 0 6px;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.25;
  }

  .page-head p {
    margin: 0;
    color: var(--muted);
    font-size: var(--text-sm);
    line-height: 1.5;
  }

  .block {
    display: grid;
    gap: 10px;
  }

  .block h3 {
    margin: 0;
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--ink);
  }

  .theme-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }

  .theme-card {
    display: grid;
    align-content: start;
    gap: 10px;
    width: 100%;
    min-width: 0;
    height: auto;
    min-height: 0;
    padding: 10px;
    border: 1px solid var(--line-faint);
    border-radius: var(--radius-surface);
    box-shadow: none;
    background: var(--surface-2);
    color: var(--ink);
    font: inherit;
    text-align: start;
    white-space: normal;
    overflow: hidden;
    cursor: pointer;
    transition:
      border-color var(--duration),
      background var(--duration);
  }

  .theme-card:hover {
    border-color: var(--line);
    background: var(--surface-2);
  }

  .theme-card.active,
  .theme-card.active:hover {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent) 6%, var(--surface-2));
  }

  .theme-preview {
    display: flex;
    height: 76px;
    border-radius: 6px;
    overflow: hidden;
    border: 1px solid rgba(128, 128, 128, 0.18);
  }

  .theme-preview.dark {
    --tp-bg: #090b0f;
    --tp-panel: #101319;
    --tp-line: #212836;
    --tp-bar: #283246;
    --tp-accent: #5b9cf6;
    background: var(--tp-bg);
  }

  .theme-preview.light {
    --tp-bg: #f2f4f8;
    --tp-panel: #ffffff;
    --tp-line: #dce2ee;
    --tp-bar: #cbd4e3;
    --tp-accent: #2563eb;
    background: var(--tp-bg);
  }

  .theme-preview.system {
    --tp-bg: #090b0f;
    --tp-panel: #101319;
    --tp-line: #212836;
    --tp-bar: #283246;
    --tp-accent: #5b9cf6;
    background: linear-gradient(125deg, #090b0f 0 50%, #f2f4f8 50% 100%);
  }

  .tp-side {
    width: 34px;
    background: var(--tp-bg);
  }

  .tp-panel {
    position: relative;
    flex: 1;
    margin: 5px 5px 5px 0;
    padding: 7px;
    border: 1px solid var(--tp-line);
    border-radius: 5px;
    background: var(--tp-panel);
    display: grid;
    align-content: start;
    gap: 5px;
  }

  .theme-preview.system .tp-panel {
    background: linear-gradient(125deg, #101319 0 52%, #ffffff 52% 100%);
  }

  .tp-bar {
    height: 6px;
    width: 48%;
    border-radius: 3px;
    background: var(--tp-bar);
  }

  .tp-line {
    height: 4px;
    width: 82%;
    border-radius: 2px;
    background: var(--tp-line);
  }

  .tp-line.short {
    width: 58%;
  }

  .tp-accent {
    position: absolute;
    right: 7px;
    bottom: 7px;
    width: 16px;
    height: 6px;
    border-radius: 3px;
    background: var(--tp-accent);
  }

  .theme-card-foot {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }

  .theme-card-foot > :global(svg) {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--muted);
  }

  .theme-card.active .theme-card-foot > :global(svg) {
    color: var(--accent);
  }

  .theme-card-foot > div {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }

  .theme-card-foot strong {
    font-size: var(--text-sm);
    font-weight: 600;
  }

  .theme-card-foot small {
    color: var(--muted);
    font-size: 11.5px;
    line-height: 1.4;
  }

  .theme-check {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border-radius: var(--radius-full);
    background: var(--accent-soft);
    color: var(--accent);
  }

  @container settings (max-width: 640px) {
    .theme-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
