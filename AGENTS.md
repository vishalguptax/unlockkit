## Project Overview

UnlockKit: a privacy lock for web apps. Wrap content in `<Lock>` and it stays hidden until the user unlocks with Face ID, Touch ID, Windows Hello or the device PIN, through WebAuthn. It is not authentication and does not replace login.

- Source of truth: `docs/SPEC.md`. Read the relevant sections before any work. Major decisions: `docs/adr/`.
- Packages: `unlockkit` (core, React, Vue, Svelte, testing) and `@unlockkit/angular`.
- Status and next step: Build log in `.agent-kit/plans/001-roadmap.md`.
- Tech stack (spec section 8): TypeScript strict, pnpm workspaces, Node.js 24 LTS, tsdown, Biome, Vitest, Playwright, Changesets.

## Commands

- Install: `pnpm install`
- Format: `pnpm format`
- Lint and import direction: `pnpm lint`
- Type-check: `pnpm typecheck`
- Unit tests: `pnpm test`; one file: `pnpm --filter unlockkit exec vitest run src/core/errors.test.ts`
- Build: `pnpm build`
- Package checks (build first): `pnpm check:package`
- End-to-end tests against the packed tarball (build first): `pnpm test:e2e`
- Everything the pre-commit hook runs: `sh .agent-kit/check.sh`

## Conventions

- Dependency direction: `adapters -> ui -> core`. Core imports nothing else; adapters never import one another.
- ESM only, named exports, small modules. Comments explain why.
- No `any`, non-null assertions or `@ts-ignore` in source.
- Conventional Commits, and one Changeset per user-visible change. No AI co-author or attribution lines in commits, pull requests or package metadata.

## Do / Don't (learned from past mistakes)

- Do fail closed: on any error, unknown state or missing support, content stays hidden.
- Don't add a runtime dependency, public export or config option that is not in the spec without approval.
- Don't work around a spec conflict. Stop, explain it and propose a spec edit.
- Don't simulate owner tasks (spec section 14). Ask for them.
- Don't use `innerHTML`; build DOM with `textContent`.

## Workflow Preferences

- Follow `.agent-kit/plans/001-roadmap.md`. Run the phases in order without stopping for review; start a phase only when the previous exit gate passes, and record results in the Build log.
- Write the failing test first for core logic, state and WebAuthn handling.
- Report a check that was not run as not run.

## Harness Profile

- Ask policy: kickoff only, non-trivial work
- Default mode: Standard. Use Strict for spec Phase 1 (core), because a bug there can reveal locked content
- Execution: single session; parallel sub-agents approved for the Vue, Svelte and Angular adapters; offer them for other independent slices
- Verification: final gate
- Always ask before: destructive commands, deleting files, dependency changes, public API changes, pushing

<!-- agent-engineering-kit:start -->
## Engineering rules (Agent Engineering Kit)

These rules apply to every task; this file's other instructions and the project's own conventions take priority. For detail, open only the section you need in `.agent-kit/RULES.md`: §1 stack, §2 workflow, §3 principles, §4 code quality, §5 testing, §6 security, §7 UI, §8 review checklist, §9 debugging, §10 git, §11 decision gates.

**Before coding**

- If the request is ambiguous, ask one focused question. Never guess silently; state each assumption you make.
- For anything beyond a trivial fix, get a plan approved before editing code.
- Read the code you'll change, and 2–3 existing files of the same kind; match their style and patterns.
- Use only APIs you have confirmed exist in the installed versions.
- Write down what "done" means as checks that pass or fail: a test, a command and its output, an observable result.

**When to ask** (§11)

- Follow the `## Harness Profile` section, if present. Start non-trivial work with the **kickoff** skill, if installed: one message, only what the Profile doesn't decide.
- Otherwise ask only at plan approval, or when the plan proves wrong, the scope outgrows it, the next step is irreversible or on the Profile's ask-before list, the context is nearly full, or 3 fixes failed.
- Never ask what the code, docs, Profile or this session answer. At most 3 questions per message, each with a recommended option.

**While coding**

- Every changed line traces to the request. Unrelated problems go in the report, not the diff.
- Add no features, options, abstractions or dependencies that weren't asked for.
- Never delete, skip or weaken a test, suppress a lint or type error, or swallow an error to make a check pass.
- Put no secrets, credentials or environment-specific values in code.
- Use the domain terms in `GLOSSARY.md` (or `CONTEXT.md`), if present.

**Done means all of these are true**

- The project's format, lint, type-check, test and build commands pass (those that exist). For a trivial change (a typo, text or a comment), run only the check that covers it, once.
- The changed behavior was exercised for real, not only compiled.
- New or changed logic has a test, or the report says why not.
- The diff passes the review checklist (§8): no dead code, debug output, commented-out code or narrating comments.
- The report lists what changed, the commands run and their results, and anything not verified. Without that evidence, it isn't done.

**Workflows**

- Skills, if installed. New project: **new-project**, before any file. Feature or multi-file change: **feature**. Small fix: **quick-fix**. Before done: **verify-change**. Commit: **ship-change**.
- When a skill says "use the X agent": delegate to your tool's X sub-agent if it has one; otherwise read `.agent-kit/agents/X.md` and do that work yourself, in a separate pass.
- When I correct a mistake, propose a lasting fix with the **learn** skill.
<!-- agent-engineering-kit:end -->
