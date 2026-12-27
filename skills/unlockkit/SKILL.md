---

name: unlockkit
description: Add a lock screen to a React, Vue, Svelte or Angular web app with UnlockKit, using Face ID, Touch ID, Windows Hello or the device PIN. Use when the user wants to hide private content until the user unlocks, lock an app after inactivity or on a tab switch, or ask for a fingerprint before an action, or when the code imports unlockkit. Not for login or passkey sign-in.
---

# UnlockKit

UnlockKit hides part of a web app until the user passes the device's own check. It runs in the browser only.

**It is not authentication.** It does not replace login, and the server must still check every request. If the user wants to sign people in with a passkey or Face ID, say so and use a login library with a server instead.

## Install

- React, Vue, Svelte: `npm install unlockkit`
- Angular: `npm install unlockkit @unlockkit/angular`

It needs HTTPS or `localhost`, and has no other dependencies. The styles load by themselves.

## Names

|                    | React             | Vue             | Svelte             | Angular              |
| ------------------ | ----------------- | --------------- | ------------------ | -------------------- |
| Import from        | `unlockkit/react` | `unlockkit/vue` | `unlockkit/svelte` | `@unlockkit/angular` |
| Lock content       | `<Lock>`          | `<Lock>`        | `<Lock>`           | `*lock`              |
| App-wide settings  | `<LockConfig>`    | `<LockConfig>`  | `<LockConfig>`     | `provideLock()`      |
| Status and actions | `useLock()`       | `useLock()`     | `useLock()`        | `injectLock()`       |
| Confirm an action  | `useConfirm()`    | `useConfirm()`  | `confirm`          | `injectConfirm()`    |

## Lock something

```tsx
import { Lock, LockConfig } from "unlockkit/react";

export function App() {
  return (
    <LockConfig appName="Acme" after="5m" onRecover={() => window.location.assign("/login")}>
      <h1>Savings</h1>
      <Lock>
        <Balance />
      </Lock>
    </LockConfig>
  );
}
```

Vue and Svelte use the same components. In Angular:

```ts
// In the component: imports: [Lock]
template: `<app-balance *lock />`;
// In the application's providers:
providers: [
  provideLock({ appName: "Acme", after: "5m", onRecover: () => location.assign("/login") }),
];
```

- `Lock` works without `LockConfig`. Use `LockConfig` once, near the root, for app-wide settings.
- To cover the whole window, use `<Lock page>`, or `*lock="undefined; page: true"` in Angular.
- `after` is the idle time (default `"5m"`, minimum 5 seconds, `false` for never). `maxAge` limits the time since the last unlock. `lockOnHide` on `LockConfig` locks when the tab is hidden.
- All locks on a page, and all tabs of the app, lock and unlock together.

## Ask before an action

```tsx
const confirm = useConfirm();

async function remove() {
  if (await confirm("Delete this project?", { actionLabel: "Delete" })) await deleteProject();
}
```

In Svelte, import `confirm` from `unlockkit/svelte`. Without the import, the browser's own `confirm()` runs and verifies nobody.

`confirm` opens a finished dialog. To ask from any other UI, such as a button, a menu item or the app's own dialog, call `verify()` there. It only opens the device's prompt:

```tsx
const { verify } = useLock(); // Svelte: lock.verify(). Angular: injectLock().verify().

<button
  onClick={async () => {
    if (await verify()) await deleteProject();
  }}
>
  Delete
</button>;
```

Call it before any other `await` in the click handler, and do nothing on `false`. `verify({ onError })` gives the reason.

## Rules

1. **Load private data inside the lock.** The content is created only after the unlock. Data that is fetched above the lock, in a parent, a loader or a Server Component, is already in the browser.
2. **Always set `onRecover`** and send the user to the normal login. A passkey can be lost, and there is no other way back in. After the server has confirmed a fresh login, call `reset()`.
3. **Set `accountId`** when several people can sign in on the same browser. Use an internal ID, never an email address.
4. **Call `setup()` and `unlock()` directly in a click handler.** Browsers can block a prompt that opens later.
5. **Do not destructure `useLock()` in Svelte**, because copies do not update. In Vue, do destructure it. In Angular, `status()` and `isLocked()` are signals.
6. **Do not use `keepMounted` for sensitive content.** It keeps the content in the page, only hidden.
7. **Do not add your own PIN or password screen.** The device already offers its PIN.
8. **Do not call `markVerified()` to skip the prompt.** It is only for right after a login that the server confirmed.

## Test

```ts
import { createFakeAuthenticator } from "unlockkit/testing";

const device = createFakeAuthenticator(); // before the app renders; approves every prompt
device.behavior = "cancel"; // the next prompt fails
device.restore();
```

Never import `unlockkit/testing` in production code. Tests do not prove that a real device prompt works, so ask the user to try it on a real device.

## Read more when needed

Every page is available as Markdown. Read only the one that you need:

- Everything with types and defaults: https://unlockkit.vishalg.in/reference.md
- One framework: https://unlockkit.vishalg.in/react.md, `vue.md`, `svelte.md` or `angular.md`
- Next.js, Nuxt, SvelteKit, Angular SSR: https://unlockkit.vishalg.in/server-rendering.md
- Own UI before an action: https://unlockkit.vishalg.in/examples/own-ui.md
- Own design, colours, translation: https://unlockkit.vishalg.in/custom-screen.md
- Lost passkeys: https://unlockkit.vishalg.in/recovery.md
- Errors and warnings: https://unlockkit.vishalg.in/troubleshooting.md
- All pages: https://unlockkit.vishalg.in/llms.txt
