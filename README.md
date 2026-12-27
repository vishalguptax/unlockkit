<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/vishalguptax/unlockkit/main/.github/brand/logo-dark.png">
    <img alt="UnlockKit" src="https://raw.githubusercontent.com/vishalguptax/unlockkit/main/.github/brand/logo-light.png" width="260">
  </picture>
</h1>

A lock screen for web apps. Hide private content until the user unlocks it with Face ID, Touch ID, Windows Hello or the device PIN. For React, Vue, Svelte and Angular.

![An account balance is locked with one click, and opens again with Unlock](https://raw.githubusercontent.com/vishalguptax/unlockkit/main/.github/demo.webp)

[Try it live](https://unlockkit.vishalg.in/) · [Documentation](https://unlockkit.vishalg.in/get-started/) · [Examples](https://unlockkit.vishalg.in/examples/) · [npm](https://www.npmjs.com/package/unlockkit)

- **Featherlight.** Under 10 kB with React, Vue or Svelte, and under 11 kB with Angular, compressed. No dependencies.
- **Zero servers.** It uses the browser's WebAuthn. Fingerprints and faces never leave the device, and no app can read them.
- **Gone, not blurred.** Locked content leaves the page, so there is nothing to peek at.
- **One lock, every tab.** All open tabs of your app lock and unlock together.

## Add it with an AI agent

Paste this into Claude Code, Codex, Cursor or another coding agent, and change the last three lines:

```text
Add UnlockKit to this app.
First read https://unlockkit.vishalg.in/llms.txt
and the page for my framework.

Lock: the billing page
Lock it after: 5 minutes without activity
If someone cannot unlock, send them to: /login
```

Or install the skill: `npx skills add vishalguptax/unlockkit --skill unlockkit`. [More about AI agents](https://unlockkit.vishalg.in/ai-agents/)

## Install it yourself

```sh
npm install unlockkit
```

For Angular: `npm install @unlockkit/angular unlockkit`

## Lock something

```tsx
import { Lock } from "unlockkit/react";

export function App() {
  return (
    <>
      <h1>Savings</h1>
      <Lock>
        <p>Balance: ₹2,84,650</p>
      </Lock>
    </>
  );
}
```

The first time, the user sets up unlock. After five idle minutes the content is hidden again. Change that with `<Lock after="1m">`.

## Ask before an action

```tsx
import { useState } from "react";
import { useConfirm } from "unlockkit/react";

export function App() {
  const confirm = useConfirm();
  const [message, setMessage] = useState("");

  async function deleteProject() {
    if (!(await confirm("Delete this project?", { actionLabel: "Delete" }))) return;
    setMessage("Project deleted");
  }

  return (
    <>
      <button type="button" onClick={deleteProject}>
        Delete project
      </button>
      <p role="status">{message}</p>
    </>
  );
}
```

`confirm()` opens a finished dialog. To ask from your own UI instead, such as a button, a menu or your own dialog, call `verify()` from `useLock()`. It only asks the device, and also answers `true` or `false`. See [Your own UI](https://unlockkit.vishalg.in/examples/own-ui/).

## What it protects, and what it does not

UnlockKit is a privacy lock. It is not authentication, and it does not replace your login.

It helps against:

- someone who looks at or uses a device that was left open
- private content that stays on the screen after the user walks away
- a sensitive action that is started by accident or by someone passing by

It does not stop:

- anyone who can use developer tools or browser extensions, or run a script on the page
- direct requests to your API. Your server must still check every request
- someone who knows the device's PIN or password
- reading data that the browser already has. Load sensitive data inside the locked component, after unlocking

The browser and the device choose how to unlock. An app cannot ask for a face only, and the device may accept its PIN instead. [More about security](https://unlockkit.vishalg.in/security/)

## Your framework

|                                  | Import from          | Guide                                            |
| -------------------------------- | -------------------- | ------------------------------------------------ |
| React 18 and newer, Next.js      | `unlockkit/react`    | [React](https://unlockkit.vishalg.in/react/)     |
| Vue 3.4 and newer, Nuxt          | `unlockkit/vue`      | [Vue](https://unlockkit.vishalg.in/vue/)         |
| Svelte 5.15 and newer, SvelteKit | `unlockkit/svelte`   | [Svelte](https://unlockkit.vishalg.in/svelte/)   |
| Angular 21 and 22                | `@unlockkit/angular` | [Angular](https://unlockkit.vishalg.in/angular/) |

## More

- [Add fingerprint or face unlock to a web app](https://unlockkit.vishalg.in/fingerprint/)
- [All options](https://unlockkit.vishalg.in/reference/)
- [When someone cannot unlock](https://unlockkit.vishalg.in/recovery/)
- [Your own lock screen](https://unlockkit.vishalg.in/custom-screen/)
- [Testing](https://unlockkit.vishalg.in/testing/)

## Browsers and devices

Tested automatically in Chromium, Firefox and WebKit. Results from real phones and computers are not in yet: see the [device matrix](https://github.com/vishalguptax/unlockkit/blob/main/docs/DEVICE-MATRIX.md). UnlockKit needs HTTPS or `localhost`.

## Contributing

See [CONTRIBUTING.md](https://github.com/vishalguptax/unlockkit/blob/main/CONTRIBUTING.md). Report security problems [privately](https://github.com/vishalguptax/unlockkit/security/policy).

## Author

Made by [Vishal Gupta](https://vishalg.in) · [LinkedIn](https://www.linkedin.com/in/vishalgupta26/) · [GitHub](https://github.com/vishalguptax) · [Sponsor](https://github.com/sponsors/vishalguptax)

MIT license. Face ID and Touch ID are trademarks of Apple Inc. Windows Hello is a trademark of Microsoft. UnlockKit is not affiliated with either.
