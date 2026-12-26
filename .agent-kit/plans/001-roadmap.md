# Plan 001: UnlockKit, end to end

> Status: Building
> Scope chosen by the owner on 2026-12-26: React, Vue, Svelte and Angular, built in one continuous run up to a release-ready 1.0.
> The spec stays the source of truth. This file adds build order, coverage and decisions. Plan 002 holds the detail for Phase 0.

## How the run works
1. Phases run in order without stopping for review. A phase starts only when the previous exit gate passes.
2. Each slice is test first and ends in a local commit.
3. After each phase: full checks, simplify, then the review agents that apply. Must-fix findings are fixed before moving on.
4. Results, surprises and anything not verified go in the Build log.
5. The run stops early only if the spec proves wrong, a gate fails three times for the same cause, or a step needs the owner.

## Always needs the owner
Creating the GitHub repository, pushing, publishing to npm, accounts, real-device and screen-reader checks, and acceptance of open audit items. Everything else continues while these wait. CI on GitHub is reported as not verified until the first push.

## Phases

### Phase 0: Foundation
Plan 002. Its last item (green CI on GitHub) waits for the repository; the same checks must pass in a fresh local clone.

### Phase 1: Core (Strict)
1. Durations: numbers, strings, 5-second minimum, clear errors.
2. Timing rule: pure functions from section 5.2, at exact boundaries, with clock changes.
3. Storage: validation, damaged, missing, blocked and full, `persist: "memory"`, account separation.
4. Activity: six events, one write per second, one timer, `visibilitychange`, `focus`, `pageshow`, `lockOnHide`, tab sync.
5. WebAuthn: support detection, setup and unlock options, six response checks, prompt replacement, `signalUnknownCredential`.
6. Errors: every browser error to its code.
7. `createLock`: derived status, stable snapshots, setup, unlock, lock, reset, destroy, attempts and recovery.
8. Confirm queue: order, `within`, `signal`, setup inside confirm.
9. `unlockkit/testing`: approve, cancel, fail, unsupported.
10. Virtual authenticator run, browser target check, size and coverage.

Gate: section 9.1 complete, at least 95% branch coverage in core, at most 4 kB.

### Phase 2: UI and React
1. CSP experiment in three engines; its result decides how styles ship.
2. Setup, lock and unsupported screens; theming, light and dark, reduced motion, right-to-left, `text` overrides.
3. Confirm dialog: native modal, focus return, Escape.
4. `Lock`: `after`, `maxAge`, `setup`, `keepMounted`, `page`, `screen`.
5. `LockConfig`, `useLock`, `useConfirm`, development warnings.
6. React 18, 19, StrictMode and React Compiler.
7. Next.js App Router fixture: no locked content in HTML, clean hydration.

Gate: sections 9.2 and 9.3 for React, no serious axe findings, at most 8 kB.

### Phase 3: Vue and Svelte
1. Vue adapter and Nuxt fixture.
2. Svelte build spike, adapter and SvelteKit fixture.

Gate: the same behaviour list and end-to-end flows, with no framework-specific change to core.

### Phase 4: Angular
1. `@unlockkit/angular` with its own TypeScript and ng-packagr.
2. `*lock`, `provideLock`, `injectLock`, `injectConfirm`.
3. SSR fixture, zoneless mode, current and previous major.

Gate: the same behaviour list and end-to-end flows.

### Phase 5: Demo and documentation
1. Demo: app, section, action and custom screen.
2. README in the order of section 11, framework guides, `SECURITY-MODEL.md`, `SECURITY.md`, `CONTRIBUTING.md`, changelog, trademark notice.
3. `DEVICE-MATRIX.md` with a step-by-step script for the owner's device tests.
4. Release workflow: Changesets, trusted publishing, provenance, `next` tag, checked against npm's current documentation.

Gate: every README example compiles and runs in a test.

### Phase 6: Audit and release readiness
1. Audit against section 13 by reviewers that did not write the code.
2. Fix critical, high and medium findings, then audit again.
3. Final API comparison with section 4 and full run from a fresh clone.
4. Hand over the owner checklist.

Gate: no open critical or high findings. 1.0 is published only after the owner's device tests pass.

## Spec coverage

| Spec section | Where it lands |
|---|---|
| 1 Product, 2 Security model | Phase 5 documents, Phase 6 audit |
| 3 Scope | All phases; "Not in v1" is a No-Go |
| 4.1 React API | Phase 2 |
| 4.2 Vue, 4.3 Svelte, 4.4 Angular API | Phases 3 and 4 |
| 4.5 to 4.8 Options, config, `useLock`, `confirm` | Phase 1 behaviour, Phases 2 to 4 per framework |
| 4.9 Core and testing, 4.10 Errors | Phase 1 (`UnlockError` starts in Phase 0) |
| 5.1 to 5.6 Core behaviour | Phase 1; recovery UI in Phase 2 |
| 6 User interface | Phase 2 |
| 7 Architecture and adapter rules | Phase 0 import rule, Phases 2 to 4 |
| 8 Tooling, size, browser targets | Phase 0; targets confirmed in Phase 1 |
| 9.1 Core tests | Phase 1 |
| 9.2 Shared behaviour list | Written in Phase 2, reused in Phases 3 and 4 |
| 9.3 End-to-end, tarball, strict CSP | Phases 2 to 4 |
| 9.4 Real devices | Prepared in Phase 5, run by the owner |
| 10 CI and release | Phase 0 and Phase 5 |
| 11 Documentation | Phase 5 |
| 13 Audit | Phase 6 |
| 14 Owner tasks | Handover checklist, Phase 6 |
| 15 Decisions | ADRs in Phase 0 |

## Spec edits

**D1. Damaged credential record.** A record that is present but malformed gives `locked` with recovery shown immediately, also with `setup="optional"`. `reset()` clears it. If storage cannot be read at all, `optional` content stays visible and `storage` is reported. Document that clearing all site data clears the lock.

**D2. What `confirm()` changes.** Confirming with an existing credential does not start or extend the session. Its time is kept in memory, per tab, and only `within` uses it, together with the last unlock. Setup always starts a session, also inside `confirm()`.

**D3. First publish.** The first npm release happens when the owner approves it. Until then the name `unlockkit` is not reserved.

**D4. Order and scope of 1.0.** All four frameworks ship in 1.0. The Phase 3 demand check and the stop for review after each phase are removed. Phases are renumbered as above.

## No-Gos
- Anything in the spec's "Not in v1" list, including server-verified unlock, which stays first for v1.1.
- Claiming device support without a recorded result.

## Main risks

| Risk | Decision |
|---|---|
| Core over 4 kB, or adapter over 8 kB | Bound: checked from Phase 0. Cut code before asking to change the budget |
| Constructable stylesheet blocked by strict CSP | Spike: first slice of Phase 2. Fallback is `unlockkit/styles.css` |
| API problem found late, after four adapters | Patch: shared behaviour list, and React finished before the others start |
| Virtual authenticator passes but real devices fail | Bound: no 1.0 before device results |
| Svelte and tsdown output share one package | Spike: start of the Svelte slice |
| Angular needs TypeScript 6.0, workspace uses 7.1 | Patch: separate pinned version |

## Build log
- 2026-12-26: scope set to all four frameworks in one run. Coverage checked against every spec section.
- 2026-12-26: Phase 0 passes in a fresh local clone; GitHub CI not verified (no repository yet). Security review of CI: gate workflow split so labels start a new run. Still needed on GitHub: the `gate-change-ok` label and owner review for `.github` and `.agent-kit`.
- 2026-12-26: Phase 1 durations, timing, storage, WebAuthn and engine built. Added beyond the spec: a session is ended when the clock moves back, so it cannot reopen later. Core size is at its 4 kB limit before the confirm queue.
