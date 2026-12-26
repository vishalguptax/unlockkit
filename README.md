# UnlockKit

A lock screen for web apps. Hide private content until the user unlocks it with Face ID, Touch ID, Windows Hello or the device PIN. For React, Vue, Svelte and Angular.

![An account balance locks after a few idle seconds and opens again with Unlock](https://raw.githubusercontent.com/vishalguptax/unlockkit/main/.github/demo.webp)

[Try it live](https://vishalguptax.github.io/unlockkit/) · [Documentation](https://vishalguptax.github.io/unlockkit/get-started/) · [Examples](https://vishalguptax.github.io/unlockkit/examples/)

- **Small.** 9.4 kB with React, 9.5 with Vue, 9.8 with Svelte, 10.7 with Angular, compressed. No dependencies.
- **No server.** It uses the browser's WebAuthn. Fingerprints and faces never leave the device, and no app can read them.
- **Really hidden.** Locked content is taken off the page, not blurred.
- **Every tab.** All open tabs of your app lock and unlock together.

## Install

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

The browser and the device choose how to unlock. An app cannot ask for a face only, and the device may accept its PIN instead. [More about security](https://vishalguptax.github.io/unlockkit/security/)

## Your framework

|                                  | Import from          | Guide                                                        |
| -------------------------------- | -------------------- | ------------------------------------------------------------ |
| React 18 and newer, Next.js      | `unlockkit/react`    | [React](https://vishalguptax.github.io/unlockkit/react/)     |
| Vue 3.4 and newer, Nuxt          | `unlockkit/vue`      | [Vue](https://vishalguptax.github.io/unlockkit/vue/)         |
| Svelte 5.15 and newer, SvelteKit | `unlockkit/svelte`   | [Svelte](https://vishalguptax.github.io/unlockkit/svelte/)   |
| Angular 21 and 22                | `@unlockkit/angular` | [Angular](https://vishalguptax.github.io/unlockkit/angular/) |

## More

- [All options](https://vishalguptax.github.io/unlockkit/reference/)
- [When someone cannot unlock](https://vishalguptax.github.io/unlockkit/recovery/)
- [Your own lock screen](https://vishalguptax.github.io/unlockkit/custom-screen/)
- [Testing](https://vishalguptax.github.io/unlockkit/testing/)

## Browsers and devices

Tested automatically in Chromium, Firefox and WebKit. Results from real phones and computers are not in yet: see the [device matrix](https://github.com/vishalguptax/unlockkit/blob/main/docs/DEVICE-MATRIX.md). UnlockKit needs HTTPS or `localhost`.

## Contributing

See [CONTRIBUTING.md](https://github.com/vishalguptax/unlockkit/blob/main/CONTRIBUTING.md). Report security problems [privately](https://github.com/vishalguptax/unlockkit/security/policy).

## Author

Made by [Vishal Gupta](https://vishalg.in) · [LinkedIn](https://www.linkedin.com/in/vishalgupta26/) · [GitHub](https://github.com/vishalguptax)

MIT license. Face ID and Touch ID are trademarks of Apple Inc. Windows Hello is a trademark of Microsoft. UnlockKit is not affiliated with either.
