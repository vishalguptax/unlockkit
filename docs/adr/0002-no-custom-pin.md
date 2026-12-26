# 0002: No custom PIN

- Status: Accepted
- Date: 2026-12-26

## Context

Some users cannot use a face or fingerprint. A PIN of our own would be a second secret to store, limit and reset, in code the page itself controls.

## Decision

Rely on the fallback the device offers, usually its PIN or password. `onRecover` sends everyone else to the app's normal login.

## Consequences

Nothing secret is stored. A device without a built-in authenticator cannot use the lock and gets recovery.
