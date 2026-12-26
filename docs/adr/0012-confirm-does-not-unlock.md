# 0012: Confirm does not unlock content

- Status: Accepted
- Date: 2026-12-26

## Context

`confirm()` and `Lock` use the same credential. If confirming started a session, approving one action would reveal every locked area.

## Decision

Confirming with an existing credential changes no session. Its time stays in memory and only `within` uses it. Setup starts a session, also from the confirm dialog.

## Consequences

Approving an action has no side effects. A user may be asked twice when they confirm and then open locked content.
