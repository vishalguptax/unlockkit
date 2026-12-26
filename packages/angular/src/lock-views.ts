import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  type InputSignal,
  inject,
  input,
  NgZone,
  type Signal,
  type TemplateRef,
  untracked,
  ViewContainerRef,
  viewChild,
} from "@angular/core";
import type { ScreenState } from "unlockkit";
import { mountScreen } from "unlockkit/internal";
import { DEFAULTS } from "./config.ts";

/** The built-in lock screen. Empty while the status is not known, which is also what a server sends. */
@Component({
  selector: "div[unlockkit-screen]",
  template: "",
  host: { "[attr.aria-busy]": "state() ? null : true" },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LockScreen {
  readonly state: InputSignal<ScreenState | undefined> = input<ScreenState>();
  readonly page: InputSignal<boolean> = input(false);

  constructor() {
    const { text } = inject(DEFAULTS);
    const zone = inject(NgZone);
    const container = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let screen: ReturnType<typeof mountScreen> | undefined;
    effect(() => {
      const state = this.state();
      const view = { page: this.page(), text: text() };
      if (!state) return;
      untracked(() => {
        // Outside the zone, so that unlocking does not start the engine's timers inside it.
        screen ??= zone.runOutsideAngular(() => mountScreen(container));
        screen.update(state, view);
      });
    });
    inject(DestroyRef).onDestroy(() => screen?.destroy());
  }
}

/** Gives kept content one element, which `Lock` hides and makes inert. */
@Component({
  selector: "div[unlockkit-content]",
  template: "<ng-container #slot />",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KeptContent {
  readonly content: InputSignal<TemplateRef<unknown> | undefined> = input<TemplateRef<unknown>>();
  protected readonly slot: Signal<ViewContainerRef> = viewChild.required("slot", {
    read: ViewContainerRef,
  });

  constructor() {
    effect(() => {
      const slot = this.slot();
      const content = this.content();
      untracked(() => content && slot.createEmbeddedView(content));
    });
  }
}
