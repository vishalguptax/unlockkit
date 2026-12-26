// Angular's own packages are published half compiled, and finish in the browser here.
import "@angular/compiler";
import { provideZonelessChangeDetection, type Type } from "@angular/core";
import { createApplication } from "@angular/platform-browser";
import { type ComponentType, createElement } from "react";
import { createRoot } from "react-dom/client";
import { mount, type Component as SvelteComponent, unmount } from "svelte";
import { createFakeAuthenticator } from "unlockkit/testing";
import { afterEach, describe, test, vi } from "vitest";
import { createApp, type Component as VueComponent } from "vue";
import { createPage, type Page } from "./page.ts";

type Cleanup = () => unknown;
type Mount = (module: Record<string, unknown>, target: HTMLElement) => Cleanup | Promise<Cleanup>;

const mounts: Record<string, Mount> = {
  "react.tsx": ({ App }, target) => {
    const root = createRoot(target);
    root.render(createElement(App as ComponentType));
    return () => root.unmount();
  },
  "vue.vue": (module, target) => {
    const app = createApp(module.default as VueComponent);
    app.mount(target);
    return () => app.unmount();
  },
  "svelte.svelte": (module, target) => {
    const app = mount(module.default as SvelteComponent, { target });
    return () => unmount(app);
  },
  "angular.ts": async ({ App, appConfig }, target) => {
    const { providers = [] } = (appConfig ?? {}) as { providers?: [] };
    const app = await createApplication({
      providers: [provideZonelessChangeDetection(), ...providers],
    });
    app.bootstrap(App as Type<unknown>, target);
    return () => app.destroy();
  },
};

const checks = import.meta.glob<{ check(page: Page): Promise<void> }>("./*/check.ts");
const examples = import.meta.glob<Record<string, unknown>>([
  "./*/react.tsx",
  "./*/vue.vue",
  "./*/svelte.svelte",
  "./*/angular.ts",
]);

let cleanups: Cleanup[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup();
  cleanups = [];
  vi.useRealTimers();
  document.body.replaceChildren();
  localStorage.clear();
  sessionStorage.clear();
});

for (const [path, loadCheck] of Object.entries(checks)) {
  const folder = path.replace("/check.ts", "");
  describe(folder.slice(2), () => {
    test.each(Object.entries(mounts))("%s", async (file, mountExample) => {
      const load = examples[`${folder}/${file}`];
      if (!load) throw new Error(`${folder}/${file} is missing`);
      const [module, { check }] = await Promise.all([load(), loadCheck()]);
      const device = createFakeAuthenticator();
      cleanups.push(() => device.restore());
      // Timers run at normal speed, and a check can also jump ahead.
      vi.useFakeTimers({
        toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"],
        shouldAdvanceTime: true,
      });
      const target = document.createElement("div");
      document.body.append(target);
      cleanups.push(await mountExample(module, target));
      await check(createPage(device));
    });
  });
}
