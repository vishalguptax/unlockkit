# 0010: ESM only

- Status: Accepted
- Date: 2026-12-26

## Context

Shipping CommonJS as well doubles the output and can load two copies of the shared state.

## Decision

Publish ES modules only.

## Consequences

Smaller and simpler. Tools that cannot load ES modules are not supported.
