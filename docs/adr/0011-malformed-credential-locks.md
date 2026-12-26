# 0011: A malformed credential record locks content

- Status: Accepted
- Date: 2026-12-26

## Context

Treating damaged data as absent is safe when setup is required. When setup is optional, absent means visible, so damage would open the lock.

## Decision

A credential record that exists but fails validation gives `locked`, with recovery shown at once. `reset()` clears it.

## Consequences

Damage never reveals content. Clearing all site data still removes the lock, because the page cannot tell that it ever existed.
