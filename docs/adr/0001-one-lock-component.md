# 0001: One Lock for app, page, section and component

- Status: Accepted
- Date: 2026-12-26

## Context

Apps need to lock areas of very different sizes. Separate components for each size would be more to learn and would overlap.

## Decision

`Lock` covers every size. `page` only changes how much space the built-in screen fills.

## Consequences

One idea to learn. Options must make sense at every size, so size-specific options are refused.
