import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createRuntime, type Runtime, type RuntimeConfig } from "./runtime.ts";

let runtime: Runtime;
let warning: ReturnType<typeof vi.fn<typeof console.warn>>;

beforeEach(() => {
  warning = vi.fn();
  vi.spyOn(console, "warn").mockImplementation(warning);
});
afterEach(() => {
  runtime.destroy();
  vi.restoreAllMocks();
});

async function subscribeTwice(config: RuntimeConfig, later: RuntimeConfig = config) {
  runtime = createRuntime(window, config);
  runtime.engine.subscribe(() => undefined);
  runtime.engine.subscribe(() => undefined);
  runtime.configure(later);
  await Promise.resolve();
}

test("warns once when there is no way to recover", async () => {
  await subscribeTwice({});
  expect(warning).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("onRecover"));
});

test("does not warn when recovery is configured right after the first lock", async () => {
  await subscribeTwice({}, { onRecover: () => undefined });
  expect(warning).not.toHaveBeenCalled();
});
