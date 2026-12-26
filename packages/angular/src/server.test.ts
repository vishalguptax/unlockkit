import "@angular/compiler";
import { Component, InjectionToken, inject, provideZonelessChangeDetection } from "@angular/core";
import { type BootstrapContext, bootstrapApplication } from "@angular/platform-browser";
import { provideServerRendering, renderApplication } from "@angular/platform-server";
import { expect, test, vi } from "vitest";
import { injectLock, Lock, provideLock } from "./index.ts";

const CREATED = new InjectionToken<() => void>("created");

@Component({ selector: "test-secret", template: "secret" })
class Secret {
  constructor() {
    inject(CREATED)();
  }
}

@Component({
  selector: "test-app",
  imports: [Lock, Secret],
  template: `
    <i>{{ lock.status() }} {{ lock.isLocked() }}</i>
    <ng-template #screen><test-secret /></ng-template>
    <test-secret *lock />
    <test-secret *lock="'5m'; keepMounted: true; screen: screen" />
  `,
})
class App {
  readonly lock = injectLock();
}

test.each(["required", "optional"] as const)(
  "the server never renders content with %s setup",
  async (setup) => {
    const problems = [vi.spyOn(console, "error"), vi.spyOn(console, "warn")];
    const created = vi.fn();

    const html = await renderApplication(
      (context: BootstrapContext) =>
        bootstrapApplication(
          App,
          {
            providers: [
              provideZonelessChangeDetection(),
              provideServerRendering(),
              provideLock({ accountId: "a", setup }),
              { provide: CREATED, useValue: created },
            ],
          },
          context,
        ),
      {
        document: "<test-app></test-app>",
        url: "http://localhost/",
        allowedHosts: ["localhost"],
      },
    );

    expect(html).toContain("<i>pending true</i>");
    expect(html.match(/<div[^>]*aria-busy="true"[^>]*><\/div>/g)).toHaveLength(2);
    expect(html).not.toContain("secret");
    expect(created).not.toHaveBeenCalled();
    for (const problem of problems) expect(problem).not.toHaveBeenCalled();
  },
);
