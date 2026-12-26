import {
  booleanAttribute,
  type ComponentRef,
  computed,
  DestroyRef,
  Directive,
  type EmbeddedViewRef,
  ErrorHandler,
  effect,
  type InputSignal,
  type InputSignalWithTransform,
  inject,
  input,
  inputBinding,
  NgZone,
  TemplateRef,
  untracked,
  ViewContainerRef,
} from "@angular/core";
import type { Duration, LockPolicy, LockStatus, ScreenState } from "unlockkit";
import { getRuntime } from "unlockkit/internal";
import { DEFAULTS, type LockConfig } from "./config.ts";
import { trackLock } from "./inject-lock.ts";
import { KeptContent, LockScreen } from "./lock-views.ts";

export interface LockScreenContext {
  /** The current state: `<ng-template #screen let-state>`. */
  readonly $implicit: ScreenState;
}

type ScreenSource =
  TemplateRef<LockScreenContext> | NonNullable<LockConfig["screen"]> | typeof LockScreen;
type View = EmbeddedViewRef<unknown> | ComponentRef<unknown>;

/**
 * Hides its element until the user has unlocked. The element is not created while locked.
 * Options go into the microsyntax: `*lock="'5m'; maxAge: '1h'; page: true"`.
 */
@Directive({ selector: "[lock]" })
export class Lock {
  /** Plain `*lock` sets an empty string, which means the default. */
  readonly after: InputSignalWithTransform<LockPolicy["after"], Duration | false | "" | undefined> =
    input(undefined, {
      alias: "lock",
      transform: (value: Duration | false | "" | undefined) => (value === "" ? undefined : value),
    });
  readonly maxAge: InputSignal<LockPolicy["maxAge"]> = input<LockPolicy["maxAge"]>(undefined, {
    alias: "lockMaxAge",
  });
  readonly setup: InputSignal<LockPolicy["setup"]> = input<LockPolicy["setup"]>(undefined, {
    alias: "lockSetup",
  });
  readonly keepMounted: InputSignalWithTransform<boolean, unknown> = input(false, {
    alias: "lockKeepMounted",
    transform: booleanAttribute,
  });
  readonly page: InputSignalWithTransform<boolean, unknown> = input(false, {
    alias: "lockPage",
    transform: booleanAttribute,
  });
  readonly screen: InputSignal<TemplateRef<LockScreenContext> | undefined> = input<
    TemplateRef<LockScreenContext> | undefined
  >(undefined, { alias: "lockScreen" });

  readonly #template = inject<TemplateRef<unknown>>(TemplateRef);
  readonly #container = inject(ViewContainerRef);
  readonly #defaults = inject(DEFAULTS);
  readonly #errorHandler = inject(ErrorHandler);
  readonly #lock = this.#track();
  readonly #screenState = computed(() =>
    getRuntime().getScreenState(this.#lock.status(), this.#lock.details()),
  );
  #content:
    | { readonly view: View; readonly records: string; readonly kept?: HTMLElement }
    | undefined;
  #shown: { readonly view: View; readonly source: ScreenSource } | undefined;

  constructor() {
    effect(() => this.#update());
  }

  #track(): ReturnType<typeof trackLock> {
    const zone = inject(NgZone);
    const destroyRef = inject(DestroyRef);
    return trackLock(
      () => ({ after: this.after(), maxAge: this.maxAge(), setup: this.setup() }),
      () => {
        // Hides content without waiting for Angular's next update: a phone can freeze a hidden page
        // first and take its picture, and an error in another component can stop the update.
        // Not immediately, because this can run while Angular is updating these same views.
        queueMicrotask(() => {
          if (!destroyRef.destroyed) zone.run(() => untracked(() => this.#update()));
        });
      },
    );
  }

  /** Must not throw: Angular would then skip the locks that come later on the page. */
  #update(): void {
    try {
      const status = this.#lock.status();
      const records = this.#defaults.records();
      const keepMounted = this.keepMounted();
      const custom = this.screen() ?? this.#defaults.screen() ?? LockScreen;
      const screen = status === "pending" ? LockScreen : custom;
      untracked(() => {
        this.#updateContent(status, records, keepMounted);
        this.#updateScreen(status === "unlocked" ? undefined : screen);
      });
    } catch (cause) {
      this.#container.clear();
      this.#content = undefined;
      this.#shown = undefined;
      this.#errorHandler.handleError(cause);
    }
  }

  #updateContent(status: LockStatus, records: string, keepMounted: boolean): void {
    const locked = status !== "unlocked";
    const old = this.#content;
    // After an account change or a reset, the next user must not find the last one's input.
    const isStale =
      old?.records !== records || Boolean(old.kept) !== keepMounted || status === "setup";
    if (old && (isStale || (locked && !keepMounted))) {
      old.view.destroy();
      this.#content = undefined;
    }
    if (!locked) this.#content ??= { ...this.#createContent(keepMounted), records };
    const kept = this.#content?.kept;
    if (!kept) return;
    // Set here, because a host binding would wait for Angular's next update.
    kept.inert = locked;
    kept.style.display = locked ? "none" : "contents";
  }

  #createContent(keepMounted: boolean): { view: View; kept?: HTMLElement } {
    if (!keepMounted) {
      return { view: this.#container.createEmbeddedView(this.#template, undefined, 0) };
    }
    const view = this.#container.createComponent(KeptContent, {
      index: 0,
      bindings: [inputBinding("content", () => this.#template)],
    });
    return { view, kept: view.location.nativeElement };
  }

  #updateScreen(source: ScreenSource | undefined): void {
    if (this.#shown?.source === source) return;
    this.#shown?.view.destroy();
    this.#shown = source && { view: this.#createScreen(source), source };
  }

  #createScreen(source: ScreenSource): View {
    const state = this.#screenState;
    if (source instanceof TemplateRef) {
      // Read through a getter, so the template follows the signal.
      const context: LockScreenContext = {
        get $implicit() {
          return state();
        },
      };
      return this.#container.createEmbeddedView(source, context);
    }
    if (source !== LockScreen) {
      return this.#container.createComponent(source, { bindings: [inputBinding("state", state)] });
    }
    return this.#container.createComponent(LockScreen, {
      bindings: [
        inputBinding("state", () => (this.#lock.status() === "pending" ? undefined : state())),
        inputBinding("page", this.page),
      ],
    });
  }
}
