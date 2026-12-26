# Plan 002: Phase 0, foundation

> Status: Built. Only item 13 (CI on GitHub) is open

## Problem
The repository has a spec and agent rules, but no package, tests or CI. Later phases need a base where every check already runs and the package is tested the way users will install it.

## Appetite
One working session. If a tool fights back, cut or replace it instead of extending the phase.

## Requirements
- R1 (Must): pnpm workspace with strict TypeScript, using the compiler flags in spec section 8.
- R2 (Must): `unlockkit` builds to ESM with types, has zero `dependencies`, and packs only intended files.
- R3 (Must): a packed tarball installs and runs in a test app outside the workspace links.
- R4 (Must): lint, format, type, unit, package, unused-code, size and import-direction checks run locally and in CI.
- R5 (Must): CI uses minimal permissions and actions pinned to a commit SHA, with no secrets for forks.
- R6 (Must): spec moved to `docs/SPEC.md` with decisions D1 to D4 from plan 001 applied.
- R7 (Must): one ADR for each of the twelve decisions in spec section 15.
- R8 (Must): the kit's `checks.conf` holds the real commands.
- R9 (Flexible): automated dependency updates through Dependabot.

## No-Gos
- No core logic, UI or adapter code.
- No Angular, Vue or Svelte packages, no demo app, and no Next.js, Nuxt or SvelteKit fixtures. Their phases create them.
- No release workflow or publishing. It arrives with the first publish.
- No export that is not in spec section 4.

## Design choices
- **First export:** `UnlockError` with its `code`, from spec section 4.10. A truly empty module would not prove that types and runtime code survive packing.
- **Import direction:** Biome's restricted-import rule with per-folder overrides, so no extra tool is needed. If it cannot express the rule, stop and propose `dependency-cruiser`.
- **pnpm version:** pinned through `packageManager`; your global pnpm stays as it is.
- **Test app:** `e2e/fixtures/vite-react`, installed from the tarball, not a workspace link.

## Development dependencies to approve
Versions are the newest compatible at install time. None reach users.

`typescript`, `tsdown`, `@biomejs/biome`, `vitest`, `@vitest/coverage-v8`, `@vitest/browser-playwright`, `@playwright/test`, `@axe-core/playwright`, `@changesets/cli`, `publint`, `@arethetypeswrong/cli`, `knip`, `size-limit`, `@size-limit/preset-small-lib`, `@types/node`. The fixture also needs `vite`, `react` and `react-dom`.

Anything not used by the end of the phase is left out until it is needed.

## Done When
1. `node --version` in the repository → at least 24.22.
2. `pnpm install --frozen-lockfile` in a fresh clone → exit 0.
3. `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` → exit 0.
4. A temporary file in `core` that imports from `ui` → `pnpm lint` fails. Removing it → passes.
5. `pnpm check:package` (publint, type resolution for ESM, knip, size) → exit 0.
6. The tarball's file list → only `dist`, `package.json`, `README.md` and `LICENSE`.
7. The packed `package.json` → no `dependencies` and no install scripts.
8. Playwright opens the fixture built from the tarball → the page shows the `code` of an `UnlockError`.
9. `sh .agent-kit/check.sh` → "checks passed", not "nothing was checked".
10. `docs/SPEC.md` exists with D1 to D4, `unlockkit-spec.md` is gone, and `AGENTS.md` points to the new path.
11. `docs/adr/` → twelve numbered records.
12. Every `uses:` in `.github/workflows/` → a 40-character commit SHA.
13. The pull request on GitHub → all CI jobs green.

## Slices
1. **Baseline.** Add `.gitattributes` first (Git converts to CRLF on this computer, which can break the kit's shell scripts). Commit the spec and kit on `main`, then branch `phase-0-foundation`. Move the spec, apply D1 to D4, write the ADRs. (R6, R7; Done When 10, 11)
2. **Workspace.** Node and pnpm pins, `.gitignore`, TypeScript, Biome and the import rule. (R1; Done When 1, 4)
3. **First export.** Failing test for `UnlockError`, then the code, then the build. (R2; Done When 3)
4. **Package checks.** Publint, type resolution, knip, size limit, Changesets, LICENSE and a short README. (R2, R4; Done When 5, 6, 7)
5. **Tarball test.** Fixture and Playwright spec. Break the export once to see it fail. (R3; Done When 8)
6. **Gate and CI.** Fill `checks.conf`, update the commands in `AGENTS.md`, add the CI workflow and Dependabot. (R4, R5, R8, R9; Done When 9, 12)
7. **Exit gate.** Fresh local clone, full run, review agents. Push and open the pull request after the owner approves. (Done When 2, 13)

## Rabbit Holes
- **TypeScript 7.1 with older tools.** Bound: if a package checker cannot read its output, spend at most three attempts, then report.
- **Windows and Linux differences.** Patch: LF line endings through `.gitattributes`, and Node scripts instead of shell where a script is needed.
- **OneDrive folder.** Patch: stay here while OneDrive is not running. If file locks appear, stop and move the project.

## Needs from the owner
- Nothing for slices 1 to 6. Node 24 is installed beside the current version and used only for this project's commands; the global version does not change.
- A GitHub repository before slice 7. Slices 1 to 6 do not need it.

## Build log
- 2026-12-26: plan written. Nothing built.
