import type { FakeAuthenticator } from "unlockkit/testing";
import { expect, vi } from "vitest";

/** What an example's `check` may do. The same check runs for every framework. */
export interface Page {
  readonly device: FakeAuthenticator;
  /** The text on the page now. */
  text(): string;
  /** Waits until the page shows this text. */
  sees(text: string): Promise<void>;
  /** Waits for a visible button with exactly this name, then clicks it. */
  click(name: string): Promise<void>;
  /** Nobody touches the page for this long. */
  wait(seconds: number): Promise<void>;
  /** Gives the page time to react, before checking that something did not happen. */
  settle(): Promise<void>;
}

export function createPage(device: FakeAuthenticator): Page {
  const button = (name: string) =>
    [...document.querySelectorAll<HTMLElement>("button")].find(
      (element) => element.textContent?.trim() === name && element.checkVisibility(),
    );
  return {
    device,
    text: () => document.body.innerText,
    sees: (text) => vi.waitFor(() => expect(document.body.innerText).toContain(text), 5000),
    async click(name) {
      const found = await vi.waitFor(() => {
        const element = button(name);
        if (!element) throw new Error(`No button "${name}" in: ${document.body.innerText}`);
        return element;
      }, 5000);
      found.click();
    },
    wait: async (seconds) => void (await vi.advanceTimersByTimeAsync(seconds * 1000)),
    settle: async () => void (await vi.advanceTimersByTimeAsync(1200)),
  };
}
