# Security

## Report a problem

Please do not open a public issue. Use [Report a vulnerability](https://github.com/vishalguptax/unlockkit/security/advisories/new) on GitHub, which only the maintainer can read. Say what you did, what you saw and which version you used. You get an answer as soon as possible, and credit in the release notes if you want it.

Fixes go into the latest version.

## What counts

UnlockKit hides content on a device that was left open. These are security problems:

- locked content is shown, or stays on the page, without an unlock
- `confirm()` returns `true` without a verified user
- one account's unlock opens another account's content

These are known limits, not vulnerabilities: someone with developer tools, a browser extension or a script on the page can get past the lock, and so can someone who knows the device's PIN. [What UnlockKit protects](https://vishalguptax.github.io/unlockkit/security/) explains why.
