<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/vishalguptax/unlockkit/main/.github/brand/logo-dark.png">
    <img alt="UnlockKit for Angular" src="https://raw.githubusercontent.com/vishalguptax/unlockkit/main/.github/brand/logo-light.png" width="260">
  </picture>
</h1>

A lock screen for Angular apps. Hide private content until the user unlocks it with Face ID, Touch ID, Windows Hello or the device PIN.

```sh
npm install @unlockkit/angular unlockkit
```

```ts
import { Component } from "@angular/core";
import { Lock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <h1>Savings</h1>
    <p *lock>Balance: ₹2,84,650</p>
  `,
})
export class App {}
```

UnlockKit is a privacy lock. It is not authentication, and it does not replace your login: anyone with developer tools can get past it, and your server must still check every request. [What it protects](https://unlockkit.vishalg.in/security/)

- [Angular guide](https://unlockkit.vishalg.in/angular/)
- [Examples](https://unlockkit.vishalg.in/examples/)
- [All options](https://unlockkit.vishalg.in/reference/)

Made by [Vishal Gupta](https://vishalg.in) · [LinkedIn](https://www.linkedin.com/in/vishalgupta26/) · [GitHub](https://github.com/vishalguptax)

MIT license. Face ID and Touch ID are trademarks of Apple Inc. Windows Hello is a trademark of Microsoft. UnlockKit is not affiliated with either.
