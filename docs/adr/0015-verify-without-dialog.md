# 0015: `verify()` for apps with their own confirmation

- Status: Accepted
- Date: 2026-12-27

## Context

`confirm()` always opens a modal dialog. An app that already has its own dialog, or wants an inline button, would show two steps. `unlock()` is no substitute: it starts a session and reveals locked content.

## Decision

Add `verify(options?)` next to the other actions. It opens the system prompt at once and resolves to `true` or `false`. It shares its rules with `confirm()`: it does not unlock content, and a missing setup is offered first.

- It returns a boolean, not a result object. An object is always truthy, so `if (await verify())` would run the action after a failure. The reason goes to an optional `onError` for that call.
- A call while another prompt is open resolves `false` instead of waiting. A prompt that opens later can lose the browser's permission from the click.
- `confirm()` has no option to hide its dialog, because its message would then silently disappear.

## Consequences

The app must say what is being approved and must call `verify()` directly from a click. `confirm()` stays the default in the documentation.
