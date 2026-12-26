# 0003: Hidden until setup by default

- Status: Accepted
- Date: 2026-12-26

## Context

Before setup there is nothing to verify against. Showing content inside `Lock` at that point would surprise developers.

## Decision

`setup` defaults to `"required"`: content stays hidden until the user sets up unlock. `"optional"` shows it until the user turns the lock on.

## Consequences

The default is safe. Apps that offer the lock as a preference must choose `"optional"`.
