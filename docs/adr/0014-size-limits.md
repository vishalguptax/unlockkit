# 0014: Size limits of 6 kB for core and 10 kB per adapter

- Status: Accepted
- Date: 2026-12-26

## Context

The first limits, 4 kB and 8 kB, were set before any code existed. The engine alone measured 4.1 kB minified and gzipped, with every check it needs.

## Decision

Raise the limits to 6 kB and 10 kB, and keep failing the build above them.

## Consequences

The package stays small without removing safety checks. Raising the limits again needs another decision.
