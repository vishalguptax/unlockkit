import {
  ApplicationRef,
  computed,
  createComponent,
  DestroyRef,
  EnvironmentInjector,
  type EnvironmentProviders,
  ErrorHandler,
  effect,
  InjectionToken,
  inject,
  inputBinding,
  makeEnvironmentProviders,
  NgZone,
  PLATFORM_ID,
  provideEnvironmentInitializer,
  runInInjectionContext,
  type Signal,
  signal,
  type Type,
  untracked,
} from "@angular/core";
import type { ConfirmRequest, LockOptions, LockText, ScreenState } from "unlockkit";
import {
  applyConfig,
  claimConfig,
  createActions,
  getRuntime,
  type LockActions,
  releaseConfig,
} from "unlockkit/internal";

export interface LockConfig extends LockOptions {
  /** App-wide lock screen: a component with a `state` signal input. */
  readonly screen?: Type<{ readonly state: Signal<ScreenState | undefined> }> | undefined;
  /** Content of the confirm dialog: a component with a `request` signal input. */
  readonly confirmScreen?:
    | Type<{ readonly request: Signal<ConfirmRequest | undefined> }>
    | undefined;
}

export interface Defaults {
  /** False until the provided config is applied. Until then, content for another account could show. */
  readonly ready: Signal<boolean>;
  readonly actions: LockActions;
  readonly screen: Signal<LockConfig["screen"]>;
  readonly text: Signal<Partial<LockText> | undefined>;
  /** Applies a changed config now, so an action never runs for the account before the change. */
  apply(): void;
}

export const DEFAULTS: InjectionToken<Defaults> = new InjectionToken("unlockkit", {
  providedIn: "root",
  factory: () => ({
    ready: signal(true),
    actions: createActions(),
    screen: signal(undefined),
    text: signal(undefined),
    apply: () => undefined,
  }),
});

export function injectIsBrowser(): boolean {
  return inject(PLATFORM_ID) === "browser";
}

function createDefaults(source: LockConfig | (() => LockConfig)): Defaults {
  const injector = inject(EnvironmentInjector);
  const zone = inject(NgZone);
  const errorHandler = inject(ErrorHandler);
  const config = computed(() =>
    typeof source === "function" ? runInInjectionContext(injector, source) : source,
  );
  const records = computed(
    () => `${config().persist ?? "local"}:${config().accountId ?? "default"}`,
  );
  const claimant = {};
  const isActive = signal(false);
  const appliedRecords = signal<string | undefined>(undefined);
  let applied: LockConfig | undefined;

  // The engine runs outside Angular's zone, but the app's callbacks belong inside it.
  const inZone = <Args extends unknown[], Result>(callback?: (...args: Args) => Result) =>
    callback && ((...args: Args) => zone.run(() => callback(...args)));

  const fillDialog =
    (component: NonNullable<LockConfig["confirmScreen"]>) =>
    (container: HTMLElement, request: ConfirmRequest) => {
      const content = createComponent(component, {
        environmentInjector: injector,
        bindings: [inputBinding("request", () => request)],
      });
      container.append(content.location.nativeElement);
      // The content must exist when the dialog opens, so the browser can focus it.
      content.changeDetectorRef.detectChanges();
      injector.get(ApplicationRef).attachView(content.hostView);
      return () => content.destroy();
    };

  const apply = () => {
    const next = config();
    if (!isActive() || next === applied) return;
    untracked(() => {
      // An invalid config throws below. Locks then wait for a valid one.
      appliedRecords.set(undefined);
      applied = undefined;
      const { screen: _, confirmScreen, onRecover, onLock, onUnlock, onError, ...options } = next;
      const runtime = getRuntime();
      zone.runOutsideAngular(() =>
        applyConfig(claimant, {
          ...options,
          onRecover: inZone(onRecover),
          onLock: inZone(onLock),
          onUnlock: inZone(onUnlock),
          onError: inZone(onError),
        }),
      );
      runtime.setDialogContent(confirmScreen && fillDialog(confirmScreen));
      applied = next;
      appliedRecords.set(records());
    });
  };

  if (injectIsBrowser()) {
    isActive.set(claimConfig(claimant, () => isActive.set(true)));
    // Counts activity on pages without a lock, so locks elsewhere do not expire too early.
    // Outside the zone, because the engine's timers would keep the app from becoming stable.
    const unsubscribe = zone.runOutsideAngular(() =>
      getRuntime().engine.subscribe(() => undefined),
    );
    inject(DestroyRef).onDestroy(() => {
      unsubscribe();
      releaseConfig(claimant);
    });
    // Runs before Angular refreshes any view, so no lock sees older settings.
    // Reported here, because an error would stop Angular before it updates the locks.
    effect(() => {
      try {
        apply();
      } catch (cause) {
        errorHandler.handleError(cause);
      }
    });
  }

  return {
    ready: computed(() => isActive() && appliedRecords() === records()),
    actions: createActions(claimant),
    screen: computed(() => config().screen),
    text: computed(() => config().text),
    apply,
  };
}

/**
 * Defaults for every lock on the page. Use it once, in the application's providers.
 * Pass a function to read signals, for example the account ID. It runs in an injection context.
 */
export function provideLock(config: LockConfig | (() => LockConfig) = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: DEFAULTS, useFactory: () => createDefaults(config) },
    provideEnvironmentInitializer(() => void inject(DEFAULTS)),
  ]);
}
