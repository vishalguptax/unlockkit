# 0006: No local signature check in v1

- Status: Accepted
- Date: 2026-12-26

## Context

A signature is useful when a party the attacker does not control checks it. Here the page would check its own result, and anyone able to change the page could remove the check.

## Decision

Check the type, challenge, origin, RP ID hash, user flags and credential ID. Do not check the signature, and document why.

## Consequences

No false claim of protection. Real assurance needs server verification, planned for v1.1.
