import "./design-system/theme/tokens.css";
import "./design-system/theme/components.css";
import "./design-system/custom/log-viewer/log-viewer.css";
import "./design-system/custom/sliding-indicator/sliding-indicator.css";
import "./design-system/custom/theme-toggle/theme-toggle.css";
import "./app.css";
import { createInertiaApp, type ResolvedComponent } from "@inertiajs/svelte";

const pages = import.meta.glob<ResolvedComponent>("./pages/**/*.svelte", { eager: true });

void createInertiaApp({
  // The server names a page, "Desktop/Index", and this finds its component.
  resolve: (name) => {
    const page = pages[`./pages/${name}.svelte`];
    if (!page) throw new Error(`There is no page ${name}`);
    return page;
  },
  progress: { color: "var(--accent)" },
});
