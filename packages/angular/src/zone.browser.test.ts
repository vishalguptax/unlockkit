// Apps that still use zone.js. In its own file, because zone.js changes the whole page.
import "zone.js";
import "@angular/compiler";
import { Component, NgZone, provideZoneChangeDetection } from "@angular/core";
import { createApplication } from "@angular/platform-browser";
import { expect, test, vi } from "vitest";
import { createFakeAuthenticator } from "../../unlockkit/src/testing/index.ts";
import { getRuntime } from "../../unlockkit/src/ui/runtime.ts";
import { Lock, provideLock } from "./index.ts";

test("the engine's timers do not keep a zone.js app unstable, and callbacks run in its zone", async () => {
  const fake = createFakeAuthenticator();
  getRuntime().engine.reset();
  await getRuntime().engine.setup();
  const onLock = vi.fn(() => NgZone.isInAngularZone());
  const inZone = vi.fn();

  @Component({ selector: "test-content", template: "secret" })
  class Content {
    constructor() {
      inZone(NgZone.isInAngularZone());
    }
  }
  @Component({ selector: "test-app", imports: [Content, Lock], template: `<test-content *lock />` })
  class App {}

  const app = await createApplication({
    providers: [provideZoneChangeDetection(), provideLock({ onLock, onRecover: () => undefined })],
  });
  const host = document.createElement("div");
  document.body.append(host);
  app.bootstrap(App, host);
  // Never resolves while a timer of the engine, five minutes here, runs inside the zone.
  await app.whenStable();
  expect(host.textContent).toBe("secret");

  getRuntime().engine.lock();
  await vi.waitFor(() => expect(host.textContent).not.toContain("secret"));
  expect(onLock).toHaveReturnedWith(true);

  [...host.querySelectorAll("button")].find((button) => !button.hidden)?.click();
  await vi.waitFor(() => expect(host.textContent).toBe("secret"));
  await app.whenStable();
  expect(inZone.mock.calls).toEqual([[true], [true]]);

  app.destroy();
  host.remove();
  fake.restore();
});
