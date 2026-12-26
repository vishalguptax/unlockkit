export interface LockText {
  readonly lockedTitle: string;
  readonly setupTitle: string;
  readonly unsupportedTitle: string;
  readonly hint: string;
  readonly unsupportedHint: string;
  readonly unlock: string;
  readonly setup: string;
  readonly verifying: string;
  readonly failed: string;
  readonly recover: string;
  readonly noRecovery: string;
  readonly confirm: string;
  readonly cancel: string;
}

export const defaultText: LockText = {
  lockedTitle: "Unlock to continue",
  setupTitle: "Set up unlock",
  unsupportedTitle: "This device can't unlock here",
  hint: "Use your device's face, fingerprint or PIN.",
  unsupportedHint: "Sign in again to continue.",
  unlock: "Unlock",
  setup: "Set up",
  verifying: "Waiting for your device…",
  failed: "That didn't work. Try again.",
  recover: "Can't unlock? Sign in again",
  noRecovery: "This app has no other way to sign in here. Contact its support team.",
  confirm: "Confirm",
  cancel: "Cancel",
};
