// Setup and helpers for the engine's tests. Importing it registers the hooks.
import { afterEach, beforeEach, expect, vi } from "vitest";
import { createEngine } from "../src/core/engine.ts";
import type { Engine, EngineConfig } from "../src/core/types.ts";
import { createFakeAuthenticator, type FakeAuthenticator } from "../src/testing/index.ts";

export const MINUTE = 60_000;
export const START = 1_800_000_000_000;
export const KEY = "unlockkit:v1:default";
export const short = { after: "1m" } as const;
export const long = { after: "5m" } as const;

export let fake: FakeAuthenticator;
let engines: Engine[];

beforeEach(() => {
  vi.useFakeTimers({ now: START, toFake: ["Date", "setTimeout", "clearTimeout"] });
  localStorage.clear();
  fake = createFakeAuthenticator();
  engines = [];
});

afterEach(() => {
  for (const engine of engines) engine.destroy();
  fake.restore();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

export function start(config: EngineConfig = {}): Engine {
  const engine = createEngine(window, config);
  engines.push(engine);
  return engine;
}

/** An engine that has been set up, with a mounted listener so timers and events are active. */
export async function startUnlocked(config: EngineConfig = {}) {
  const engine = start(config);
  const listener = vi.fn();
  const unsubscribe = engine.subscribe(listener);
  expect(await engine.setup()).toBe(true);
  listener.mockClear();
  return { engine, listener, unsubscribe };
}

export const act = () => window.dispatchEvent(new Event("pointerdown"));
export const fromOtherTab = (key: string | null) =>
  window.dispatchEvent(new StorageEvent("storage", { key }));

/** Stays active for `ms`, with one event every 10 seconds. */
export function stayActive(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 10_000) {
    vi.advanceTimersByTime(10_000);
    act();
  }
}

export function hide(state: "hidden" | "visible") {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  document.dispatchEvent(new Event("visibilitychange"));
}

/** A system prompt that stays open until it is aborted. */
export const keepPromptOpen = () =>
  vi.spyOn(navigator.credentials, "get").mockImplementationOnce(
    (options) =>
      new Promise((_resolve, reject) => {
        options?.signal?.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        );
      }),
  );
