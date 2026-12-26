# 0013: The app can mark the user as verified after a login

- Status: Accepted
- Date: 2026-12-26

## Context

On a device without a built-in authenticator, content with required setup could never open: after a new login, setup was still impossible. A PIN or password built into the lock was considered, but every app already has a login, and a second secret must be stored, reset and rate-limited.

## Decision

Add `markVerified()`. The app calls it after its server confirms a fresh login by any method. It starts a normal session with the usual time limits.

## Consequences

Passwords, one-time codes and single sign-on all work without code here. An app that calls it because an old token is still valid defeats the lock, since the token does not show who is at the device. The documentation must say so.
