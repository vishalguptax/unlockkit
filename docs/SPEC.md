# UnlockKit: Specification, Execution Plan and Audit Plan

|           |                                                                                 |
| --------- | ------------------------------------------------------------------------------- |
| Package   | `unlockkit` (npm), `@unlockkit/angular`                                         |
| Tagline   | Face ID, Touch ID and Windows Hello app lock for React, Vue, Svelte and Angular |
| License   | MIT                                                                             |
| Spec date | 2026-12-26                                                                      |
| Status    | In progress. Build order and log: `.agent-kit/plans/001-roadmap.md`             |

## 0. How to use this document

This file is the source of truth for the project.

Rules for the agent executing it:

1. Work one phase at a time, in order. Do not start a phase until the previous phase's exit gate passes.
2. **MUST** is a requirement. **SHOULD** needs a written reason to skip. Anything in section 3's "Not in v1" list is out of scope.
3. If the spec is wrong or contradicts how a browser really behaves, stop, explain the conflict, and propose a spec edit. Do not silently work around it.
4. Write the failing test first for core logic, state and WebAuthn handling.
5. Do not add a runtime dependency, public export or config option that is not in this document without approval.
6. Report real results. A check that was not run is reported as not run.
7. Section 14 lists tasks only the human owner can do. Ask for them; never simulate them.

Kickoff prompt:

```text
Read docs/SPEC.md and .agent-kit/plans/001-roadmap.md fully. Continue from
the Build log. Run each phase's exit gate before starting the next one, and
record the results.
```

Audit prompt (use a fresh session, so the reviewer is not anchored on the author's reasoning):

```text
Read docs/SPEC.md. Audit the repository against section 13. For every item
report PASS, FAIL or NOT VERIFIED with evidence (file:line or command output).
Do not fix anything. List failures by severity.
```

---

## 1. Product

### Problem

Web apps lack the "unlock with your face or fingerprint" lock that banking apps have. Developers must combine a WebAuthn library, an idle timer, tab syncing and a custom lock screen.

### Goal

Wrap something in `<Lock>` and it is locked. One component and one function cover the common cases.

### Users

Developers of web apps showing private information: finance, health, HR and admin tools, shared computers, and installable web apps.

### Principles

1. **Simple first.** The basic example needs one import and one wrapper.
2. **Fail closed.** On any error, unknown state or missing support, content stays hidden.
3. **Honest security.** Never claim more protection than exists (section 2).
4. **No lockout.** A user can always get back in through the app's normal login.
5. **Native feel.** Each adapter follows its framework's conventions.
6. **Zero runtime dependencies.**

---

## 2. Security model

This section MUST appear, in plain language, in the README.

### What v1 protects against

- Someone glancing at or using an unlocked, unattended device.
- Private content staying on screen after the user walks away.
- Accidental or casual use of a sensitive action.

### What v1 does not protect against

- Anyone who can use DevTools, browser extensions, or run script on the page (including XSS).
- Direct calls to the app's API. **The server must enforce its own authorization.**
- Someone who knows the device PIN or password.
- Data already sent to the browser. Server-rendered HTML, framework payloads and caches can contain content that `<Lock>` hides.

UnlockKit is a **privacy lock**. It is not authentication, and it does not replace login.

### Required facts for all documentation

- UnlockKit never receives or stores fingerprints or face data. The device performs the check.
- The browser and device choose the unlock method. An app cannot force "face only", and the device may accept its PIN or password.
- Fetch sensitive data _after_ unlock, inside the locked component.
- Do not use the words "military-grade", "unhackable", "bank-level security" or "enterprise-grade".

---

## 3. Scope

### In v1

- Lock a whole app, page, section or component with the same `<Lock>`
- `confirm()` to verify the user before an action, and `verify()` for apps with their own confirmation
- Lock on inactivity, on manual request, and optionally when the tab is hidden
- State shared by all locks in the page and across tabs
- Built-in setup screen, lock screen and confirm dialog; each replaceable
- Recovery hook, custom text, theming, accessibility
- Fake authenticator for developers' own tests
- React, Vue, Svelte and Angular, built in that order and all part of 1.0

### Not in v1

| Item                                                                | When                 |
| ------------------------------------------------------------------- | -------------------- |
| Server-verified unlock and confirm                                  | v1.1, first priority |
| Reusing the app's existing login passkeys                           | v1.1                 |
| Phone or security-key unlock when the device has no built-in option | v1.x                 |
| Encrypted storage using WebAuthn PRF                                | v2                   |
| Devtools panel, more frameworks, React Native                       | On demand            |
| Webcam snapshots, sirens, blocking DevTools, raw biometric access   | Never                |

---

## 4. Public API

The API below is a contract. Names and defaults change only through a spec edit.

### 4.1 React

```tsx
import { Lock, LockConfig, useConfirm, useLock } from "unlockkit/react";

// Basic
<Lock>
  <SalaryDetails />
</Lock>

// With settings
<Lock after="1m">
  <SalaryDetails />
</Lock>

// Optional app-wide defaults
<LockConfig appName="Acme" after="5m" onRecover={() => goToLogin()}>
  <App />
</LockConfig>

// Protect an action
const confirm = useConfirm();
if (await confirm("Delete account?")) await deleteAccount();

// Manual control
const { isLocked, status, lock, setup, reset } = useLock();
```

### 4.2 Vue

```vue
<script setup lang="ts">
import { Lock, useConfirm } from "unlockkit/vue";
const confirm = useConfirm();
</script>

<template>
  <Lock after="5m"><SalaryDetails /></Lock>
</template>
```

### 4.3 Svelte 5

```svelte
<script lang="ts">
  import { Lock, confirm } from "unlockkit/svelte";
</script>

<Lock after="5m"><SalaryDetails /></Lock>
```

### 4.4 Angular

```ts
import { Lock, injectConfirm, injectLock, provideLock } from "@unlockkit/angular";

// app.config.ts
providers: [provideLock({ appName: "Acme", after: "5m" })];

// template: a structural directive, because content projected into a wrapper
// component is created even when it is not displayed
`<salary-details *lock="'5m'" />`;
```

### 4.5 `Lock` options

| Option        | Type                                   | Default      | Meaning                                                                                                |
| ------------- | -------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------ |
| `after`       | `Duration \| false`                    | `"5m"`       | Lock after this much inactivity. `false` disables idle locking                                         |
| `maxAge`      | `Duration \| false`                    | `false`      | Lock this long after the last verification, even if active                                             |
| `setup`       | `"required" \| "optional"`             | `"required"` | `required`: hidden until the user sets up unlock. `optional`: visible until the user turns the lock on |
| `keepMounted` | `boolean`                              | `false`      | Keep content in the page but hidden and `inert`. Preserves form input; gives weaker privacy            |
| `page`        | `boolean`                              | `false`      | Built-in screen fills the viewport as a modal dialog, so the page behind it cannot be reached          |
| `screen`      | Render prop, slot, snippet or template | Built-in     | Custom lock screen                                                                                     |

`Duration` is a number of milliseconds or a string such as `"30s"`, `"5m"` or `"1h"`. Minimum is 5 seconds. Invalid values throw a clear error in development and production.

### 4.6 `LockConfig` options

`after`, `maxAge` and `setup` from above as defaults, plus:

| Option               | Type                                   | Default                         | Meaning                                                                                                     |
| -------------------- | -------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `appName`            | `string`                               | `document.title`, then hostname | Name shown during setup                                                                                     |
| `accountId`          | `string`                               | `"default"`                     | Opaque ID that separates people sharing a browser. Do not use an email address                              |
| `rpId`               | `string`                               | Current hostname                | WebAuthn relying party ID                                                                                   |
| `lockOnHide`         | `boolean`                              | `false`                         | Lock when the tab becomes hidden                                                                            |
| `persist`            | `"local" \| "memory"`                  | `"local"`                       | `memory` requires unlock on every page load, separately in each tab                                         |
| `text`               | `Partial<LockText>`                    | English                         | Override any visible text                                                                                   |
| `screen`             | Same as on `Lock`                      | Built-in                        | Default lock screen for every `Lock`                                                                        |
| `confirmScreen`      | Render prop, slot, snippet or template | Built-in                        | Custom content for the `confirm()` dialog. Receives `{ message, actionLabel, needsSetup, approve, cancel }` |
| `onRecover`          | `() => void \| Promise<void>`          | none                            | Send the user to normal login                                                                               |
| `onLock`, `onUnlock` | `() => void`                           | none                            | Notifications                                                                                               |
| `onError`            | `(error: UnlockError) => void`         | none                            | Failures, including cancelled prompts                                                                       |

- A page has one active config. A second `LockConfig` logs a development warning, and its locks show nothing, because the active account may be another one. It takes over when the first is removed.
- A missing `onRecover` logs one development warning.
- Changing `accountId` switches to that account's records immediately.

### 4.7 `useLock()` result

| Member           | Meaning                                                                                                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `status`         | See section 5.1                                                                                                                   |
| `isLocked`       | `status !== "unlocked"`                                                                                                           |
| `lock()`         | Lock everything now                                                                                                               |
| `setup()`        | Start setup. Call from a click                                                                                                    |
| `unlock()`       | Start verification. Call from a click                                                                                             |
| `reset()`        | Remove this account's setup and session. Call after the user logs in again                                                        |
| `markVerified()` | Start a session without the device. Call only after the server confirmed a fresh login, never because an old token is still valid |
| `verify()`       | Verify the user for one action, without a dialog. See section 4.11. Call from a click                                             |

`useLock()` uses the global defaults, not the settings of a surrounding `<Lock>`.

### 4.8 `confirm(message, options?)`

Returns `Promise<boolean>`.

1. Opens a dialog with the message, because the system prompt cannot display custom text.
2. The user's click on the dialog button starts the system prompt. This also gives the browser the user gesture it may require.
3. Resolves `true` only after successful verification. Cancel, failure, abort and lack of support resolve `false`. It never rejects for these.
4. If setup is missing, the dialog offers setup; successful setup counts as verification.
5. Only one dialog is open at a time. Later calls wait in order.

6. Confirming with an existing credential does not start or extend the session, so it never unlocks a `<Lock>`. Setup always starts a session, also from this dialog.

Options: `actionLabel?: string`, `signal?: AbortSignal`, and `within?: Duration` (skip the prompt if verified this recently; default is always prompt). `within` counts from the last unlock or the last successful `confirm()` in this tab, whichever is later. The time of the last `confirm()` is kept in memory only, and is forgotten when content locks. Changing the account cancels open and waiting confirmations.

### 4.9 Framework-free core and testing

```ts
import { createLock } from "unlockkit";
import { createFakeAuthenticator } from "unlockkit/testing";
```

- `createLock(config)` returns `getStatus(policy)`, `subscribe(listener)`, `setup`, `unlock`, `lock`, `reset`, `confirm`, `verify` and `destroy`.
- The fake authenticator can approve, cancel, fail or report no support.
- Production entry points MUST NOT import `unlockkit/testing`.

### 4.10 Errors

`UnlockError extends Error` with a stable `code`:

| Code                  | Cause                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `cancelled`           | `NotAllowedError`. Browsers deliberately do not separate cancel, timeout and missing credential |
| `unsupported`         | No WebAuthn or no built-in authenticator                                                        |
| `insecure-context`    | Not HTTPS or localhost                                                                          |
| `invalid-domain`      | `SecurityError`, such as a wrong `rpId` or an IP address                                        |
| `verification-failed` | Response failed the checks in section 5.4                                                       |
| `aborted`             | Stopped by the app or replaced                                                                  |
| `storage`             | Storage is blocked or full                                                                      |
| `unknown`             | Anything else, with the original in `cause`                                                     |

### 4.11 `verify(options?)`

Returns `Promise<boolean>`. For apps that show their own confirmation: it opens the system prompt without any interface of UnlockKit.

1. Opens the prompt synchronously, so the user's click still counts. The app says what is being approved.
2. Resolves `true` only after successful verification. Cancel, failure, abort and lack of support resolve `false`. It never rejects for these.
3. If setup is missing, it opens the setup prompt; successful setup counts as verification and starts a session, as in 4.8.
4. Verifying with an existing credential does not start or extend the session.
5. While another prompt is open, it resolves `false` and leaves that prompt alone. It does not wait.

Options: `signal` and `within` as in 4.8, and `onError?: (error: UnlockError) => void`, called with the reason when this prompt fails, before the `onError` of `LockConfig`. It is not called when the answer is `false` without a failed prompt: another prompt was open, the signal was already aborted, or a lock, a reset or an account change stopped it.

The result is a boolean, because an object would be truthy after a failure too.

---

## 5. Core behaviour

### 5.1 Status

| Status        | Meaning                                      | Content visible                                      |
| ------------- | -------------------------------------------- | ---------------------------------------------------- |
| `pending`     | Server render, or browser state not read yet | No                                                   |
| `setup`       | Supported, but not set up                    | Only with `setup="optional"`, reported as `unlocked` |
| `locked`      | Verification needed                          | No                                                   |
| `verifying`   | System prompt open                           | No                                                   |
| `unlocked`    | Verified and within policy                   | Yes                                                  |
| `unsupported` | Device or browser cannot do it               | Only with `setup="optional"`, reported as `unlocked` |

Status is **derived** from stored records, policy and time. It MUST NOT be stored separately.

### 5.2 Timing rule

Several `<Lock>`s can have different `after` values and still share one verification. A timer per component is wrong: content idle past its limit could unlock itself when activity resumes. Record the longest inactive gap since verification instead.

```ts
interface Session {
  verifiedAt: number | null;
}
interface Activity {
  lastActivityAt: number;
  maxIdleGap: number;
}
interface Policy {
  after: number | false;
  maxAge: number | false;
}

export function isVerified(s: Session, a: Activity, p: Policy, now: number): boolean {
  if (s.verifiedAt === null) return false;
  if (now < s.verifiedAt || now < a.lastActivityAt) return false; // clock moved back
  const idle = Math.max(a.maxIdleGap, now - a.lastActivityAt);
  if (p.after !== false && idle >= p.after) return false;
  return p.maxAge === false || now - s.verifiedAt < p.maxAge;
}

export const onActivity = (a: Activity, now: number): Activity => ({
  maxIdleGap: Math.max(a.maxIdleGap, now - a.lastActivityAt),
  lastActivityAt: Math.max(now, a.lastActivityAt),
});
```

- Verify: write `{ lastActivityAt: now, maxIdleGap: 0 }`, then `{ verifiedAt: now }`.
- Lock: remove the session record. Removal works even when storage is full, and a missing record means not verified.
- A session from the future means the clock moved back. End it, or content would reopen when the clock catches up.
- These functions MUST be pure, with time passed in.

### 5.3 Activity, time and tabs

- Activity events: `pointerdown`, `pointermove`, `keydown`, `wheel`, `touchstart`, `scroll`. Listeners are passive and on the capture phase.
- Record activity at most once per second. Before recording, re-read storage.
- Use one timer, set for the nearest expiry of any mounted policy. No polling.
- Re-evaluate on `visibilitychange`, `focus` and `pageshow`, _before_ recording activity. This covers sleep, throttled timers and the back/forward cache.
- `lockOnHide` MUST ignore visibility changes while a system prompt is open. If the tab is still hidden one second after the last prompt ends, lock. It also works while no `Lock` is mounted.
- Cross-tab sync uses `localStorage` and its `storage` event. No BroadcastChannel.

### 5.4 WebAuthn

**Setup** calls `navigator.credentials.create()` with:

| Field                      | Value                                                                                                           |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `challenge`                | 32 random bytes, new each time                                                                                  |
| `rp`                       | `{ id: rpId, name: appName }`                                                                                   |
| `user.id`                  | 32 random bytes, **never** the app's user ID. Reusing the ID used by a login passkey could replace that passkey |
| `user.name`, `displayName` | `"<appName> lock"`                                                                                              |
| `pubKeyCredParams`         | ES256 (`-7`), RS256 (`-257`)                                                                                    |
| `authenticatorSelection`   | `platform`, `residentKey: "discouraged"`, `userVerification: "required"`                                        |
| `attestation`              | `"none"`                                                                                                        |
| `timeout`                  | 60 000 ms                                                                                                       |

**Unlock** calls `navigator.credentials.get()` with a new challenge, `rpId`, the stored credential in `allowCredentials` (transport `internal`), and `userVerification: "required"`.

**Checks on every response**, all required:

1. `clientDataJSON.type` is `webauthn.create` or `webauthn.get`, as expected.
2. The challenge equals the one just generated.
3. The origin equals `location.origin`.
4. The RP ID hash in the authenticator data matches SHA-256 of `rpId`.
5. The user-present and **user-verified** flags are set.
6. For unlock, the credential ID equals the stored one.

The signature is not checked in v1. Local code verifying a local signature adds no protection against someone who can change that code. Document this; server verification in v1.1 is the real solution.

Other rules:

- Never open a system prompt on page load. Start it from a click.
- Do not lazy-load code or await a network request between the click and the WebAuthn call. Browsers can discard the user gesture.
- Only one prompt at a time. Starting another aborts the first.
- Detect support with `isUserVerifyingPlatformAuthenticatorAvailable()`, not the user agent.
- On `reset()`, call `PublicKeyCredential.signalUnknownCredential()` where available, as best effort.

Known platform constraints to document:

- Setup is per browser and device. Some platforms still save a visible, synced passkey despite `discouraged`, and it may be offered on the app's login page if that uses passkeys.
- `localhost` works. IP addresses such as `127.0.0.1` do not.
- Embedded frames need `Permissions-Policy` for `publickey-credentials-get` and `publickey-credentials-create`.
- Some in-app browsers have no WebAuthn support.

### 5.5 Storage

| Key                                   | Value                     |
| ------------------------------------- | ------------------------- |
| `unlockkit:v1:<accountId>:credential` | `{ id, rpId, createdAt }` |
| `unlockkit:v1:<accountId>:session`    | `Session`                 |
| `unlockkit:v1:<accountId>:activity`   | `Activity`                |

- Validate everything read. Treat a malformed session or activity record as absent, which means not verified.
- A credential record that is present but malformed gives `locked` with recovery shown immediately, also with `setup="optional"`. Treating it as absent would reveal optional content. `reset()` clears it.
- If storage cannot be read at all, content with `setup="optional"` stays visible, because no lock could have been turned on. Content with `setup="required"` stays hidden.
- Clearing all site data also clears the lock. The page cannot detect this; document it.
- Never store biometric data, challenges, names or email addresses.
- If storage is blocked, keep state in memory, report `storage` once, and stay fail-closed. A tab that already read a credential keeps its lock. Locking and resetting still try to remove the stored records, and a change from another tab ends a session held in memory, also with `persist: "memory"`.
- Errors thrown by the app's callbacks go to the page's error handler. They never stop other locks from closing.
- With `persist: "memory"`, only the credential record uses `localStorage`.

### 5.6 Recovery

- After two failed or cancelled attempts, show "Can't unlock? Sign in again".
- Show it immediately on unsupported devices and when the credential record is malformed.
- It calls `onRecover`. Without `onRecover`, explain that the app has no recovery set up.
- After a successful login the app calls `reset()`, and the user sets up unlock again.
- On a device that cannot unlock, setting up again is impossible. The app calls `markVerified()` after its server confirms the login. Content opens and then follows the same time limits.
- Recovery alone MUST NOT unlock content.
- Apps SHOULD call `lock()` at logout.

---

## 6. User interface

- Write the built-in screens **once**, in framework-free DOM code. Adapters mount them. This prevents four versions from drifting apart.
- Custom `screen` receives `{ status, error, attempts, canRecover, setup, unlock, recover }`. Show recovery when `canRecover` is true; `recover` is undefined without `onRecover`.
- Method-neutral default text: "Unlock to continue", "Set up unlock", "Use your device's face, fingerprint or PIN".
- Build DOM with `textContent`, never `innerHTML`.
- Theme through CSS custom properties: `--uk-bg`, `--uk-fg`, `--uk-muted`, `--uk-accent`, `--uk-accent-fg`, `--uk-radius`, `--uk-font`.
- Follow the page's `color-scheme` (light when it declares none) and reduced motion. Support right-to-left layout.
- Host page resets such as Tailwind's must not break the screens. With `--uk-accent` alone, button text stays readable.
- Styles work without a separate CSS import, using a constructable stylesheet. Tested under a strict `style-src 'self'` policy in Chromium, Firefox and WebKit. `unlockkit/styles.css` holds the same rules for apps that prefer an import.
- Server output is a small neutral placeholder that remains usable without styles.

Accessibility, WCAG 2.2 AA:

- Confirm uses a native modal `<dialog>` with a label. Focus returns to the starting element on close; Escape cancels.
- Section locks do not steal focus when they appear. Page locks move focus to their heading.
- Status and errors are announced through a polite live region.
- Full keyboard support, visible focus, and targets of at least 24 by 24 CSS pixels.
- With `keepMounted`, hidden content is `inert` and hidden from assistive technology.

---

## 7. Architecture

```text
unlockkit/
  packages/
    unlockkit/
      src/
        core/        state, timing, storage, activity, WebAuthn, errors
        ui/          framework-free screens and styles
        react/
        vue/
        svelte/
        testing/
        index.ts
    angular/         @unlockkit/angular
  apps/
    demo/            public demo and manual device testing
  e2e/
    fixtures/        next, nuxt, sveltekit, angular, vite-react
    specs/
  docs/
    SPEC.md  SECURITY-MODEL.md  DEVICE-MATRIX.md  adr/
  .changeset/
  .github/workflows/
```

Dependency direction, checked in CI: `adapters -> ui -> core`. Core imports nothing else, and adapters never import one another.

Design rules:

- Core is a factory with closures. No global side effects at import time.
- Browser access (clock, storage, credentials, document) is passed into core so it can be tested. These are internal seams, not public plugins.
- The page-wide instance is created on first browser use, never on the server. No server-side state may be shared between requests.
- Immutable snapshots with stable references, so React does not re-render without a change.
- Listeners and timers start with the first subscriber and stop with the last.
- Prefer deleting an abstraction to adding one. An interface needs two real implementations, one of which may be a test fake.

### Adapter requirements

|           | React                                       | Vue                             | Svelte                           | Angular                            |
| --------- | ------------------------------------------- | ------------------------------- | -------------------------------- | ---------------------------------- |
| Supported | 18, 19                                      | 3.4+                            | 5.15+                            | Current and previous major         |
| State     | `useSyncExternalStore` with server snapshot | `shallowRef`                    | `createSubscriber` or runes      | Signals                            |
| Content   | `children`                                  | Default slot                    | Snippet                          | Structural directive               |
| Server    | Next.js App Router                          | Nuxt                            | SvelteKit                        | Angular SSR                        |
| Specific  | `"use client"`, StrictMode, React Compiler  | `defineComponent`, no SFC build | Ship through `@sveltejs/package` | Standalone, zoneless, `ng-packagr` |

Why Angular is a separate package: its build format and TypeScript range differ from the others (section 8). This replaces the earlier idea of `unlockkit/angular`.

Required in every adapter:

- Locked children are never created unless `keepMounted` is set, and are destroyed on lock.
- Server output never contains locked children. Hydration produces no warnings.
- All adapters pass the same behaviour test list (section 9.2).

React Server Components need a prominent warning: server-rendered children passed to `<Lock>` are sent to the browser in the page payload even while hidden. Fetch private data in a client component mounted after unlock.

---

## 8. Tooling and standards

Versions seen on npm on 2026-12-26. Use the newest compatible version at setup and commit the lockfile.

| Purpose             | Tool                                        | Version seen    |
| ------------------- | ------------------------------------------- | --------------- |
| Package manager     | pnpm workspaces                             | 12.31           |
| Development runtime | Node.js 24 LTS, at least 24.22              |                 |
| Language            | TypeScript, strict                          | 7.1             |
| Build               | tsdown                                      | 0.23            |
| Svelte build        | @sveltejs/package                           | 4.0             |
| Angular build       | ng-packagr                                  | 22.3            |
| Lint and format     | Biome                                       | 2.6             |
| Unit tests          | Vitest, with browser mode for DOM behaviour | 5.1             |
| End-to-end tests    | Playwright                                  | 1.66            |
| Accessibility tests | @axe-core/playwright                        | 4.14            |
| Package checks      | publint, @arethetypeswrong/cli, knip        | 0.3, 0.18, 6.58 |
| Bundle size         | size-limit                                  | 14.3            |
| Releases            | Changesets                                  | 3.2             |

**Known conflict:** ng-packagr 22.3 requires TypeScript `>=6.0 <6.1`. `packages/angular` MUST pin its own TypeScript version. Shared types must compile under both.

TypeScript: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `isolatedDeclarations`. No `any`, no non-null assertions, and no `@ts-ignore` in source.

Package:

- ESM only, with an `exports` map and types for each entry.
- `sideEffects` lists only CSS files.
- Frameworks are optional peer dependencies. Zero `dependencies`.
- `files` allowlist. Include source maps, README and LICENSE.
- No install scripts, telemetry or network requests.

Browser targets: Chrome and Edge 111+, Safari 16.4+, Firefox 122+. Confirm these during Phase 1 and correct them here if a required API is missing.

Size budgets, minified and gzipped, excluding the framework:

| Entry                                      | Limit |
| ------------------------------------------ | ----- |
| Core logic, without UI                     | 6 kB  |
| `unlockkit` entry, with the confirm dialog | 10 kB |
| Any adapter including built-in UI          | 10 kB |
| `@unlockkit/angular`                       | 11 kB |

Code: named exports, small modules, no commented-out code. Comments explain why. Conventional Commits, and one Changeset per user-visible change.

---

## 9. Testing

### 9.1 Core unit tests

Use a controlled clock. At minimum:

- Locks at exactly `after`; still unlocked one millisecond before.
- Two policies: the short one locks, and **stays locked** when activity resumes; the long one stays unlocked.
- `maxAge` expires despite activity.
- Clock moved backwards, device sleep, and restored back/forward cache page.
- Manual lock, reset and account switch.
- Corrupt, missing, blocked and full storage.
- Each of the six WebAuthn checks fails independently.
- Every browser error maps to the right code.
- Second prompt aborts the first; `confirm` queue order; abort signal.
- Listener and timer cleanup.

Coverage for `core`: at least 95% of branches. Coverage never justifies a test without a meaningful assertion.

### 9.2 Shared adapter behaviour list

1. Children are not created while pending, locked or in setup.
2. Unlock creates children; lock destroys them.
3. `keepMounted` preserves form input and makes it inert. An account change or a reset destroys it.
4. Two locks share one verification but follow their own `after`.
5. Option changes take effect without remounting.
6. Custom screen receives working actions.
7. `confirm` and `verify` resolve correctly for approve, cancel and unsupported.
8. Unmounting leaves no listeners, timers or open dialogs.
9. Server output has no locked content, and hydration is clean.

### 9.3 End-to-end

- Run the main flows with Playwright's Chromium virtual authenticator through the DevTools protocol: setup, unlock, cancel, idle, two tabs, reload and recovery.
- Run non-WebAuthn behaviour in Chromium, Firefox and WebKit.
- Run axe on every built-in screen.
- Run against the **packed npm tarball**, not workspace source.
- Include a strict Content Security Policy test.
- A virtual authenticator does not prove that real Face ID, Touch ID or Windows Hello works.

### 9.4 Real devices

Record date, versions and result in `docs/DEVICE-MATRIX.md`. Required before 1.0:

| Device                            | Browsers                          |
| --------------------------------- | --------------------------------- |
| Windows 11 with Windows Hello     | Chrome, Edge, Firefox             |
| Mac with Touch ID                 | Safari, Chrome, Firefox           |
| iPhone with Face ID               | Safari, Chrome, installed web app |
| Android with fingerprint          | Chrome, installed web app         |
| Computer without an authenticator | Chrome: recovery path             |

For each: setup, unlock, cancel, device PIN fallback, idle lock, sleep and wake, second tab, deleted passkey, and `confirm`.

---

## 10. Continuous integration

On every pull request, with independent jobs in parallel:

1. Install with a frozen lockfile
2. Lint, format check and type check
3. Unit and adapter tests, including React 18 and 19
4. Build, publint, type-resolution check, unused-code check, size budget and import-direction check
5. End-to-end tests against the packed tarball

Workflow security: minimal `permissions`, third-party actions pinned to a commit SHA, and no secrets for pull requests from forks. Enable automated dependency updates.

Release:

- A pull request that runs `pnpm changeset version` sets the new version. When a human merges it into `main`, GitHub tests, publishes, tags and releases it.
- Publish from GitHub Actions through npm trusted publishing (OIDC) with provenance. No long-lived npm token.
- Checked on 2026-12-26: npm asks for an existing package before a trusted publisher can be set up, so the owner publishes the first version by hand. New trusted publishers allow only staged publishing by default, which Changesets does not support yet, so allow direct `npm publish` in the npm settings. A new trusted publisher must be used within 2 days.
- npm adds provenance only when the GitHub repository is public.
- The release workflow does nothing until the owner sets the repository variable `RELEASES_ENABLED` to `true`.
- Pre-releases use the `next` tag.

---

## 11. Documentation

README order:

1. One-sentence description and a short demo recording
2. Install and the basic example, before anything else
3. Protect an action
4. What it protects and what it does not
5. Framework tabs or links
6. Options, recovery, custom screen, testing
7. Browser and device support, from **tested** results only

Also provide `SECURITY.md` with a private reporting route, `CONTRIBUTING.md`, a changelog, and an ADR for each major decision in section 15.

npm keywords: `app-lock`, `lock-screen`, `biometric`, `webauthn`, `passkey`, `face-id`, `touch-id`, `windows-hello`, `idle-lock`, `react`, `vue`, `svelte`.

State in the README that Face ID and Touch ID are Apple trademarks, Windows Hello is a Microsoft trademark, and the project is not affiliated with either. Do not use their logos.

---

## 12. Execution plan

### Phase 0: Foundation

- [ ] Workspace, TypeScript, Biome, Vitest, Playwright, Changesets, CI
- [ ] Empty `unlockkit` package that builds and packs correctly
- [ ] ADRs for section 15

**Exit gate:** CI passes from a clean clone, and a packed tarball imports into a test app.

### Phase 1: Core

- [ ] Durations and timing rule
- [ ] Storage, activity and cross-tab sync
- [ ] WebAuthn setup and unlock, response checks, errors
- [ ] `createLock`, confirm queue and fake authenticator
- [ ] Confirm browser targets

**Exit gate:** all section 9.1 tests pass, the coverage and size targets are met, and setup and unlock work with the virtual authenticator.

### Phase 2: UI and React

- [ ] Built-in screens, dialog, theming and accessibility
- [ ] CSP experiment from section 6
- [ ] `Lock`, `LockConfig`, `useLock`, `useConfirm`
- [ ] React 18, React 19, StrictMode and Next.js fixtures

**Exit gate:** sections 9.2 and 9.3 pass for React with no hydration warnings and no serious axe violations.

### Phase 3: Vue and Svelte

- [ ] Both adapters, with Nuxt and SvelteKit fixtures

**Exit gate:** sections 9.2 and 9.3 pass for both without framework-specific changes to core.

### Phase 4: Angular

- [ ] `@unlockkit/angular` with its own TypeScript version and SSR fixture

**Exit gate:** sections 9.2 and 9.3 pass, including zoneless mode.

### Phase 5: Demo and documentation

- [ ] Demo with four examples: app, section, action and custom screen
- [ ] README, security model, framework guides and device test script
- [ ] Release workflow

**Exit gate:** every README example compiles and runs in a test.

### Phase 6: 1.0

- [ ] Independent audit using section 13
- [ ] Full device matrix, tested by the owner
- [ ] API review and final documentation

**Exit gate:** no open critical or high findings, and every audit item is PASS or explicitly accepted by the owner. 1.0 is not published before the device matrix passes.

---

## 13. Audit plan

Report each item as PASS, FAIL or NOT VERIFIED, with evidence.

| Severity | Meaning                                                                        |
| -------- | ------------------------------------------------------------------------------ |
| Critical | Content is revealed without verification, or a user's login passkey is damaged |
| High     | Permanent lockout, false security claim, data leak or supply-chain weakness    |
| Medium   | Broken feature, accessibility failure or API mismatch                          |
| Low      | Polish or maintainability                                                      |

**Security**

- [ ] Every error path fails closed. Try throwing from each injected browser dependency
- [ ] All six response checks exist and each has a failing test
- [ ] `user.id` is random, and challenges are never reused
- [ ] Locked content is absent from the DOM, server HTML and hydration output
- [ ] Content cannot reappear through resumed activity, sleep, back/forward cache or another tab
- [ ] Recovery cannot unlock content
- [ ] No `innerHTML`, `eval`, network requests or stored personal data
- [ ] `accountId` separation works

**Reliability**

- [ ] No prompt opens without a click, and nothing asynchronous delays the prompt after it
- [ ] No lockout after a deleted passkey, cleared storage or blocked storage
- [ ] No leaked listeners or timers after repeated mounting
- [ ] No state is shared between server requests

**API and packaging**

- [ ] Public exports and defaults match section 4 exactly
- [ ] All adapters pass the same list
- [ ] Tarball contains only intended files, and all types resolve
- [ ] Zero runtime dependencies, and size budgets met
- [ ] Test utilities are absent from production bundles

**Accessibility**

- [ ] Keyboard-only and screen-reader checks completed by a person
- [ ] Focus, announcements, contrast, zoom and reduced motion

**Claims and release**

- [ ] README states the limits in section 2, with no prohibited marketing terms
- [ ] Support table matches recorded device results
- [ ] CI permissions, pinned actions, provenance and branch protection

---

## 14. Owner tasks

These need the owner's accounts, devices or judgement:

- [ ] Create the GitHub repository and the npm organization `unlockkit`
- [ ] Approve the first npm publish. On 2026-12-26 `unlockkit` was unregistered, but it is not reserved until something is published
- [ ] Optionally register `unlockkit.dev`, which appeared unregistered on the same date. `unlockkit.com` is taken
- [ ] Consider a trademark check. Only a basic web search was done
- [ ] Configure npm trusted publishing and two-factor authentication
- [ ] Test on real devices

---

## 15. Decisions

| #   | Decision                                               | Reason                                                                                                                              |
| --- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | One `<Lock>` for app, page, section and component      | One idea to learn                                                                                                                   |
| 2   | No custom PIN                                          | The device already provides a fallback, and a second secret adds risk. `onRecover` covers the rest                                  |
| 3   | Hidden until setup by default                          | Showing content inside `<Lock>` would be surprising                                                                                 |
| 4   | Derived status with a longest-idle-gap record          | Prevents self-unlocking with different time limits                                                                                  |
| 5   | `storage` events instead of BroadcastChannel           | State is already in `localStorage`; one mechanism is enough                                                                         |
| 6   | No local signature check                               | It would suggest protection that does not exist                                                                                     |
| 7   | Built-in UI written once in plain DOM                  | Avoids four drifting copies                                                                                                         |
| 8   | Angular in its own package                             | Different build format and TypeScript range                                                                                         |
| 9   | All four frameworks in 1.0, React built first          | Owner's decision on 2026-12-26. React goes first so API problems surface before the other adapters copy them                        |
| 10  | ESM only                                               | Simpler and smaller; supported by current toolchains                                                                                |
| 11  | A malformed credential record locks content            | Treating it as absent would reveal content that uses optional setup                                                                 |
| 12  | `confirm()` does not unlock content                    | Approving one action should not reveal everything on the page                                                                       |
| 13  | `markVerified()` instead of a built-in PIN or password | Any login method works, and no second secret is stored. Without it, devices with no authenticator could never open required content |
| 14  | Size limits of 6 kB and 10 kB, 11 kB for Angular       | The engine alone measured 4.1 kB. Cutting checks to save about 1 kB is not worth it                                                 |
| 15  | `verify()` returns a boolean and shows no dialog       | Apps with their own confirmation need no second one. A result object would be truthy after a failure                                |

## 16. References

- [WebAuthn Level 3](https://www.w3.org/TR/webauthn-3/)
- [MDN: Web Authentication API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API)
- [npm: Trusted publishing](https://docs.npmjs.com/trusted-publishers)
- [npm: Package name guidelines](https://docs.npmjs.com/package-name-guidelines)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Closest existing package: [kd-screen-guard](https://github.com/KhvichaDev/kd-screen-guard)
