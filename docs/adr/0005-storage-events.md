# 0005: Storage events for tab sync

- Status: Accepted
- Date: 2026-12-26

## Context

Locking one tab should lock the others. The shared state is already in `localStorage`, which notifies other tabs when it changes.

## Decision

Use the `storage` event only. No BroadcastChannel.

## Consequences

One mechanism to test. With `persist: "memory"`, tabs do not share a session, as specified.
