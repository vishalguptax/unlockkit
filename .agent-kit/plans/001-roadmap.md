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
8. `markVerified()`, then the confirm queue: order, `within`, `signal`, setup inside confirm. The public `createLock` ships with the dialog in Phase 2.
9. `unlockkit/testing`: approve, cancel, fail, unsupported.
10. Virtual authenticator run, browser target check, size and coverage.

Gate: section 9.1 complete, at least 95% branch coverage in core, at most 6 kB.

### Phase 2: UI and React
1. CSP experiment in three engines; its result decides how styles ship.
2. Setup, lock and unsupported screens; theming, light and dark, reduced motion, right-to-left, `text` overrides.
3. Confirm dialog: native modal, focus return, Escape.
4. `Lock`: `after`, `maxAge`, `setup`, `keepMounted`, `page`, `screen`.
5. `LockConfig` with app-wide `screen` and `confirmScreen`, `useLock`, `useConfirm`, development warnings.
6. React 18, 19, StrictMode and React Compiler.
7. Next.js App Router fixture: no locked content in HTML, clean hydration.

Gate: sections 9.2 and 9.3 for React, no serious axe findings, at most 10 kB.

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

**D5. Additions approved on 2026-12-26.** `markVerified()` (Phase 1), app-wide `screen` and `confirmScreen` (Phase 2, then every adapter), size limits of 6 kB and 10 kB, and parallel agents for Vue, Svelte and Angular once React passes its gate. A built-in PIN or password was rejected.

## No-Gos
- A PIN or password screen, stored or checked by this package.
- Anything in the spec's "Not in v1" list, including server-verified unlock, which stays first for v1.1.
- Claiming device support without a recorded result.

## Main risks

| Risk | Decision |
|---|---|
| Core over 6 kB, or adapter over 10 kB | Bound: checked from Phase 0. Cut code before asking to change the budget |
| Constructable stylesheet blocked by strict CSP | Spike: first slice of Phase 2. Fallback is `unlockkit/styles.css` |
| API problem found late, after four adapters | Patch: shared behaviour list, and React finished before the others start |
| Virtual authenticator passes but real devices fail | Bound: no 1.0 before device results |
| Svelte and tsdown output share one package | Spike: start of the Svelte slice |
| Angular needs TypeScript 6.0, workspace uses 7.1 | Patch: separate pinned version |

## Build log
- 2026-12-26: scope set to all four frameworks in one run. Coverage checked against every spec section.
- 2026-12-26: Phase 0 passes in a fresh local clone; GitHub CI not verified (no repository yet). Security review of CI: gate workflow split so labels start a new run. Still needed on GitHub: the `gate-change-ok` label and owner review for `.github` and `.agent-kit`.
- 2026-12-26: Phase 1 durations, timing, storage, WebAuthn and engine built. Added beyond the spec: a session is ended when the clock moves back, so it cannot reopen later. Core size is at its 4 kB limit before the confirm queue.
- 2026-12-26: `markVerified()` and the confirm queue built. Setup, unlock, confirm, unrecognised user, deleted passkey and wrong domain verified with Chromium's virtual authenticator. Core measures 4.4 kB of 6 kB. Not verified: real devices; browser targets in Firefox and WebKit.
- 2026-12-26: CSP experiment done. Constructable stylesheets work under `style-src 'self'` in Chromium, Firefox and WebKit; `<style>` elements do not. Browser targets confirmed against MDN compatibility data. Playwright's WebKit on Windows lacks `getAuthenticatorData()`, real Safari has it since 16.
- 2026-12-26: two independent reviews of the core found cases where content could stay visible: throwing callbacks, `lockOnHide` during a prompt or with nothing mounted, storage failures, invalid configuration. All reported findings fixed with a regression test each. Test-quality review still running.
- 2026-12-26: React adapter built, with a behaviour list of 20 tests that every adapter must pass (`packages/unlockkit/test/adapter-behaviour.ts`). Sizes: core logic 4.7 kB, `unlockkit` entry with dialog 6.7 kB, React with all screens 8.1 kB. Open for React: React 18, Next.js, axe and end-to-end flows.
- 2026-12-26: at the owner's request, Vue, Svelte, Angular and the core test gaps now run in parallel, each in its own worktree. Shared code (`src/core`, `src/ui`, the behaviour list) is changed only in the main session. This starts before the React gate is complete; adapters are merged only after it passes.
- 2026-12-26: React checked against the official React docs, and run from the packed tarball: 16 end-to-end tests pass (strict CSP, axe in light and dark, reload, idle, two tabs, deleted passkey, Firefox, WebKit, Next.js 16 with React Compiler). The behaviour list passes on React 19.3 and 18.3, with and without StrictMode. Found and fixed: development warnings shown in production, equal landmarks for several locks.
- 2026-12-26: the Vue, Svelte and Angular agents are paused at the owner's request to keep the computer free. Their worktrees hold unfinished work.
- 2026-12-26: Vue adapter merged (8.2 kB). It passes the shared behaviour list, and Nuxt passes end to end. The core tests now catch all 17 breaks a reviewer had found uncaught; core branch coverage 97.9%.
- 2026-12-26: fixed in all adapters, with shared tests: kept form input survived an account change or reset; removing `LockConfig` left an empty dialog open; a second `LockConfig` showed content under the first one's account and never took over. Fixed in the core: changing `persist` could bring back a session that had been locked.
- 2026-12-26: private repository created at the owner's request, https://github.com/vishalguptax/unlockkit. CI there has not run yet; it runs on pull requests and on `main`.
- 2026-12-26: Svelte adapter merged (8.6 kB). It passes the shared behaviour list, and SvelteKit passes end to end. The tarball test proves that the package holds one runtime. Svelte 5.15 is the lowest version that compiles the components, so the spec now says 5.15+. For the docs: data returned by a SvelteKit `load` function is in the page HTML even while locked.
- 2026-12-26: owner's order for the rest: finish the code first (Angular, release workflow, audit of the code). Then research the best current way to do documentation, examples and demos, write a plan, show it to the owner, and build it after that. The plan must include:
  - Search: people who look for "react lock screen", "lock screen for web app", "app lock", "Face ID in React", "idle lock", "privacy screen" and similar, per framework, should find UnlockKit. Research the real search terms first. Cover npm (name, description, keywords), GitHub (description, topics, README) and the docs site (one page per framework and use case, titles, structured data, sitemap, speed). State only what the package does, and never present it as authentication.
  - Copy-paste lock screens for custom designs: plain CSS, Tailwind and shadcn style. The built-in screen stays the default.
  - Every example is compiled and run in a test (spec section 12, Phase 5).
  - One website with a landing page and the documentation together (owner's request, 2026-12-26). The landing page has a live lock that visitors can try, a short code example per framework, what it protects and what it does not, and size and browser support from tested results only. Compare documentation site tools, hosting and domain options during the research. The domain and hosting account are the owner's decision.
  - Before approval, the owner gets a working landing page demo (sleek design, live lock, light and dark, mobile) together with the written plan. The full site is built only after the owner approves both.
- 2026-12-26: Angular adapter merged. It passes the shared behaviour list, and Angular 22 with server rendering passes end to end; Angular 21 was checked once by hand. It shares the page's one lock through `unlockkit/internal`, which is not public API.
- 2026-12-26: a review of the built-in UI and a security audit are done, and their findings are fixed with a regression test each. Most serious: a suspended React render or an error in another Svelte component could leave locked content visible. Content is now hidden directly when the lock closes. Known limit, for the docs: content that `keepMounted` moved elsewhere with a portal stays visible, so apps must close portals on `isLocked`.
- 2026-12-26: at the owner's request, large files were split: React and Vue into one module per component or hook, the engine's types and page events out of `engine.ts`, and the engine's tests by topic. No behaviour changed.
- 2026-12-27: website built with Astro and Starlight: the approved landing page and 26 documentation pages. Examples are real files that the pages show, the demos run and one shared test per example checks in all four frameworks. README, SECURITY.md, CONTRIBUTING.md, device matrix and first Changeset written. The deployment workflow stays off until the repository variable `WEBSITE_ENABLED` is `true`.
- 2026-12-27: found while checking popular libraries: above an open Radix dialog (shadcn/ui), the buttons of `confirm()` ignored the mouse and Escape closed the other dialog. Fixed for the dialog and the page lock (`src/ui/modal.ts`), with tests, and checked by hand with Radix and Base UI. Reka UI and Bits UI not checked.
- 2026-12-27: at the owner's request the site has an Indian touch: rupees, names, a kolam drawing and a Hindi lock screen example. Sound and vibration were discussed and left out: devices give their own feedback, and apps can use `onUnlock`.
- 2026-12-27: Lighthouse with phone settings, on a local server: home 100 in all categories; idle timeout page 98 and custom screen page 96 for speed, 100 for accessibility and search. No serious axe findings on the pages checked. The website workflow and GitHub Pages have not run yet.
- 2026-12-27: address decided by the owner: `unlockkit.vishalg.in` on GitHub Pages. All links and package metadata use it. DNS and Pages are not set up yet.
- 2026-12-27: no demo moves the page any more: all 15 were clicked through at 1280 and 390 px wide, and the landing page demo in every state. This also found that the light behind the landing demo covered its "lock it now" button. Fixed.
- 2026-12-27: Lighthouse with phone settings on a local server: every page has 100 for accessibility, best practices and search. Speed is 100 on the documentation pages when measured alone, and 98 to 100 on the home page over five runs. The rest is noise of the measuring computer.
- 2026-12-27: logo chosen by the owner: a kolam flower with a keyhole, as the o of the word logo and alone as the icon. A plain blue circle with a keyhole was dropped, because it is close to the 1Password logo. The large word in the home page footer uses it too. Files for npm and GitHub are in `.github/brand`.
- 2026-12-27: the examples on the home page can be tried now. Before, they needed five screens of scrolling and nothing in them could be clicked. The menu comes back when scrolling up, the first screen links to the documentation, and the footer links to the main pages.
- 2026-12-27: the owner approved going live. The repo is public, `main` holds the work, and GitHub Pages serves the website for unlockkit.vishalg.in; the DNS record is still missing. First run on GitHub: every end-to-end job passed; the unit test job lacked its browser, now fixed. Version 0.1.0 is prepared; publishing needs the owner's npm login.
- 2026-12-27: `unlockkit` and `@unlockkit/angular` 0.1.0 are on npm, published by the owner. https://unlockkit.vishalg.in/ is live with HTTPS. Next: trusted publishing, so GitHub can release later versions.
- 2026-12-27: every demo on the website asks the visitor's real device, on the owner's request. Before, only the first one did. All demos share one passkey. Accounts, custom screen, recovery and shared device stay simulated, because they need several people or an unlock that fails. Checked with Chromium's virtual authenticator, not with a real device.
- 2026-12-27: added `skills/unlockkit/SKILL.md`, a documentation page for AI agents and rules at the top of `llms.txt`. For the next npm version: ship a short agent file inside the package, which needs a spec change.
- 2026-12-27: `verify()` added at the owner's request, for apps that ask from their own button or dialog (spec 4.11, ADR 0015). It put the Svelte bundle 0.1 kB over its limit, so the build now removes the whitespace of the styles inside the JavaScript. Svelte is at 9.98 of 10 kB: the next addition needs room first. Not checked: real devices, and whether a slide or hold gesture counts as a click for phone browsers.
- 2026-12-27: 0.2.0 is on npm, published by hand. Releases are now automatic from `main` at the owner's request: tests, publish, one tag and one GitHub release. The first automatic one needs the owner to add the trusted publisher on npm for both packages, at most 2 days before. Until then, nothing of this has published anything.
- 2026-12-27: the owner raised every size limit to 20 kB (ADR 0014). The README and the home page still say 10 and 11 kB, which is true today: update them when a bundle grows past it.
- Open: spec proposals. 4.9 should list `markVerified` for `createLock`. 4.8 should say that an invalid `within` rejects.
- Open: Chrome and Firefox on iOS 26.2 are reported to say that no unlock exists when it does (fixed in 26.3), so UnlockKit shows "unsupported" there. Focus falls back to the page after unlocking. Spec sections 4.4 to 4.6 do not yet describe Angular's function form of `provideLock` and its component-class screens.
