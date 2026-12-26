# 0008: Angular in its own package

- Status: Accepted
- Date: 2026-12-26

## Context

Angular libraries need their own build format, and ng-packagr 22.3 accepts only TypeScript 6.0, while the workspace uses 7.1.

## Decision

Publish `@unlockkit/angular` separately, with its own pinned TypeScript. The other adapters stay in `unlockkit`.

## Consequences

Angular users install two packages, and shared types must compile under both TypeScript versions.
