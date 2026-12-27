// Angular's own packages are published half compiled, and finish in the browser here.
import "@angular/compiler";
import {
  type ApplicationRef,
  Component,
  DestroyRef,
  type EnvironmentProviders,
  ErrorHandler,
  Injectable,
  inject,
  input,
  provideZonelessChangeDetection,
  signal,
  type Type,
} from "@angular/core";
import { createApplication } from "@angular/platform-browser";
import type { ConfirmRequest, LockPolicy, ScreenState } from "unlockkit";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  createFakeAuthenticator,
  type FakeAuthenticator,
} from "../../unlockkit/src/testing/index.ts";
import { getRuntime } from "../../unlockkit/src/ui/runtime.ts";
import {
  type AppSpec,
  describeAdapter,
  type MountApp,
} from "../../unlockkit/test/adapter-behaviour.ts";
import { injectConfirm, injectLock, Lock, provideLock } from "./index.ts";

async function bootstrap<App>(
  container: HTMLElement,
  component: Type<App>,
  ...providers: EnvironmentProviders[]
): Promise<{ app: ApplicationRef; instance: App; errors: unknown[] }> {
  const errors: unknown[] = [];
  const handleError = (error: unknown) => {
    errors.push(error);
    console.error(error);
  };
  const app = await createApplication({
    providers: [
      provideZonelessChangeDetection(),
      { provide: ErrorHandler, useValue: { handleError } },
      ...providers,
    ],
  });
  const host = document.createElement("div");
  container.append(host);
  const { instance } = app.bootstrap(component, host);
  return { app, instance, errors };
}

@Component({ selector: "test-content", template: `<input [attr.data-content]="index()" />` })
class Content {
  readonly index = input.required<number>();
  readonly onContent = input.required<AppSpec["onContent"]>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.onContent()("destroyed", this.index()));
  }

  ngOnInit(): void {
    this.onContent()("created", this.index());
  }
}

@Component({
  selector: "test-screen",
  template: `<button type="button" data-default-screen>{{ state()?.status }}</button>`,
})
class DefaultScreen {
  readonly state = input<ScreenState>();
}

@Component({
  selector: "test-confirm",
  template: `<button type="button" data-approve (click)="request()?.approve()">{{
    request()?.message
  }}</button>`,
})
class ConfirmScreen {
  readonly request = input<ConfirmRequest>();
}

const mountAngular: MountApp = async (container, initial) => {
  const spec = signal(initial);

  @Component({
    selector: "test-app",
    imports: [Content, Lock],
    template: `
      @for (options of spec().locks; track $index) {
        <ng-template #custom let-screen>
          <button
            type="button"
            [attr.data-custom]="$index"
            (click)="screen.status === 'setup' ? screen.setup() : screen.unlock()"
          >{{ screen.status }}</button>
        </ng-template>
        <test-content
          *lock="
            options.after;
            maxAge: options.maxAge;
            setup: options.setup;
            keepMounted: options.keepMounted;
            page: options.page;
            screen: options.customScreen ? custom : undefined
          "
          [index]="$index"
          [onContent]="spec().onContent"
        />
      }
    `,
  })
  class App {
    readonly spec = spec;
    private readonly lock = injectLock();
    readonly status = this.lock.status;
    readonly verify = this.lock.verify;
    readonly confirm = injectConfirm();
  }

  const start = () =>
    bootstrap(
      container,
      App,
      ...(spec().config
        ? [
            provideLock(() => {
              const { customScreen, customConfirm, ...config } = spec().config ?? {};
              return {
                ...config,
                screen: customScreen ? DefaultScreen : undefined,
                confirmScreen: customConfirm ? ConfirmScreen : undefined,
              };
            }),
          ]
        : []),
    );
  let current = await start();

  return {
    async update(next) {
      // Providers belong to an application, so adding or removing them needs another one.
      const isSameApp = Boolean(next.config) === Boolean(spec().config);
      if (!isSameApp) current.app.destroy();
      spec.set(next);
      if (isSameApp) await current.app.whenStable();
      else current = await start();
    },
    unmount: () => current.app.destroy(),
    confirm: (message) => current.instance.confirm(message),
    verify: (options) => current.instance.verify(options),
    status: () => current.instance.status(),
  };
};

describeAdapter("Angular", mountAngular);

describe("Angular only", () => {
  let fake: FakeAuthenticator;
  let container: HTMLElement;
  let app: ApplicationRef | undefined;

  beforeEach(() => {
    localStorage.clear();
    getRuntime().engine.reset();
    fake = createFakeAuthenticator();
    container = document.createElement("div");
    document.body.append(container);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    if (app && !app.destroyed) app.destroy();
    app = undefined;
    container.remove();
    fake.restore();
    vi.restoreAllMocks();
  });

  async function start<App>(component: Type<App>, ...providers: EnvironmentProviders[]) {
    const started = await bootstrap(container, component, ...providers);
    app = started.app;
    return started;
  }
  const shows = (text: string) => vi.waitFor(() => expect(container.textContent).toBe(text));

  test("a lock whose duration turns invalid hides its content", async () => {
    const after = signal<LockPolicy["after"]>("5m");
    @Component({ selector: "test-app", imports: [Lock], template: `<p *lock="after()">secret</p>` })
    class App {
      readonly after = after;
    }
    const { errors } = await start(App);
    await getRuntime().engine.setup();
    await shows("secret");

    after.set("1s");
    await vi.waitFor(() => expect(errors).not.toEqual([]));
    expect(container.textContent).toBe("");

    after.set("5m");
    await shows("secret");
  });

  test("a config that turns invalid hides content instead of keeping old settings", async () => {
    const accountId = signal("a");
    const after = signal<LockPolicy["after"]>("5m");
    @Component({ selector: "test-app", imports: [Lock], template: `<p *lock>secret</p>` })
    class App {}
    const { errors } = await start(
      App,
      provideLock(() => ({ accountId: accountId(), after: after() })),
    );
    await getRuntime().engine.setup();
    await shows("secret");

    accountId.set("b");
    after.set("1s");
    await vi.waitFor(() => expect(errors).not.toEqual([]));
    await shows("");

    accountId.set("a");
    after.set("5m");
    await shows("secret");
  });

  test.each([false, true])(
    "content is hidden before Angular updates when a hidden tab locks (keepMounted: %s)",
    async (keepMounted) => {
      @Component({
        selector: "test-app",
        imports: [Lock],
        template: `<p *lock="undefined; keepMounted: keepMounted">secret</p>`,
      })
      class App {
        readonly keepMounted = keepMounted;
      }
      await start(App, provideLock({ lockOnHide: true }));
      await getRuntime().engine.setup();
      await shows("secret");
      const secret = container.querySelector("p");

      vi.spyOn(document, "hidden", "get").mockReturnValue(true);
      vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
      expect(secret?.checkVisibility()).toBe(false);
      expect(secret?.isConnected).toBe(keepMounted);
    },
  );

  test("content is hidden when an error stops Angular's update", async () => {
    @Component({
      selector: "test-app",
      imports: [Lock],
      template: `{{ value }}<p *lock>secret</p>`,
    })
    class App {
      readonly lock = injectLock();
      get value(): string {
        if (this.lock.status() === "locked") throw new Error("broken");
        return "";
      }
    }
    const { errors } = await start(App);
    await getRuntime().engine.setup();
    await shows("secret");

    getRuntime().engine.lock();
    await vi.waitFor(() => expect(errors).not.toEqual([]));
    expect(container.textContent).not.toContain("secret");
  });

  test("an action right after an account change is for the new account", async () => {
    const accountId = signal("a");
    @Component({ selector: "test-app", template: "" })
    class App {
      readonly lock = injectLock();
    }
    const { instance } = await start(
      App,
      provideLock(() => ({ accountId: accountId() })),
    );

    accountId.set("b");
    expect(await instance.lock.setup()).toBe(true);
    expect(localStorage.getItem("unlockkit:v1:a:credential")).toBeNull();
    expect(localStorage.getItem("unlockkit:v1:b:credential")).not.toBeNull();
  });

  test("a config that is not set does not switch a limit off", async () => {
    vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ["Date"] });
    @Component({
      selector: "test-app",
      imports: [Lock],
      template: `<p *lock="undefined; maxAge: undefined">secret</p>`,
    })
    class App {}
    await start(App, provideLock({ after: undefined }));
    await getRuntime().engine.setup();
    await shows("secret");

    vi.setSystemTime(Date.now() + 5 * 60_000);
    window.dispatchEvent(new Event("focus"));
    vi.useRealTimers();
    await vi.waitFor(() => expect(container.textContent).not.toContain("secret"));
  });

  test("options also work as attributes of a template", async () => {
    @Component({
      selector: "test-app",
      imports: [Lock],
      template: `<ng-template lock="5m" lockMaxAge="1h" lockPage lockKeepMounted>secret</ng-template>`,
    })
    class App {}
    await start(App);
    await vi.waitFor(() => expect(container.querySelector(".uk-page")).not.toBeNull());
    await getRuntime().engine.setup();
    await shows("secret");
    getRuntime().engine.lock();

    await vi.waitFor(() => expect(container.querySelector("[inert]")?.textContent).toBe("secret"));
  });

  test("a service that reads the lock can also supply the config", async () => {
    @Injectable({ providedIn: "root" })
    class Session {
      readonly lock = injectLock();
      readonly accountId = signal("a");
    }
    @Component({ selector: "test-app", imports: [Lock], template: `<p *lock>secret</p>` })
    class App {
      readonly session = inject(Session);
    }
    const { instance } = await start(
      App,
      provideLock(() => ({ accountId: inject(Session).accountId() })),
    );

    expect(await instance.session.lock.setup()).toBe(true);
    await shows("secret");
    expect(localStorage.getItem("unlockkit:v1:a:credential")).not.toBeNull();
  });

  test("a custom confirm dialog gets focus", async () => {
    @Component({ selector: "test-app", template: "" })
    class App {
      readonly confirm = injectConfirm();
    }
    const { instance } = await start(App, provideLock({ confirmScreen: ConfirmScreen }));
    const result = instance.confirm("Pay?");
    await vi.waitFor(() => expect(document.activeElement?.textContent).toBe("Pay?"));

    app?.destroy();
    expect(await result).toBe(false);
    expect(document.querySelector("dialog")).toBeNull();
  });
});
