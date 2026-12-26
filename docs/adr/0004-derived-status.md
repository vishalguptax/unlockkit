# 0004: Derived status with a longest-idle-gap record

- Status: Accepted
- Date: 2026-12-26

## Context

Locks with different time limits share one verification. With a timer per lock, content that passed its limit could unlock itself when activity resumes.

## Decision

Store when the user verified and the longest inactive gap since then. Derive every status from those, the policy and the time.

## Consequences

A short lock stays locked while a longer one stays open. Status is never stored, so it cannot go stale.
