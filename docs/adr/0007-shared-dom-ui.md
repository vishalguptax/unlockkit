# 0007: Built-in UI written once in plain DOM

- Status: Accepted
- Date: 2026-12-26

## Context

Four frameworks need the same screens, wording and accessibility behaviour.

## Decision

Write the screens in framework-free DOM code. Adapters mount and remove them.

## Consequences

Fixes reach every framework at once. The screens cannot use framework features, and `screen` exists for apps that need them.
