import type { Page } from "@playwright/test";

export interface Device {
  /** Whether the next prompt recognises the user. */
  recognise(isUserVerified: boolean): Promise<void>;
  forgetPasskeys(): Promise<void>;
}

/** Gives the page a virtual platform authenticator. Chromium only. */
export async function addDevice(page: Page): Promise<Device> {
  const devTools = await page.context().newCDPSession(page);
  await devTools.send("WebAuthn.enable");
  const { authenticatorId } = await devTools.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return {
    recognise: async (isUserVerified) => {
      await devTools.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified });
    },
    forgetPasskeys: async () => {
      await devTools.send("WebAuthn.clearCredentials", { authenticatorId });
    },
  };
}

/** Collects console errors and warnings, uncaught errors and CSP violations. */
export function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  return problems;
}
