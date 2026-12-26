## UnlockKit review rules

Section numbers refer to the project spec. Report as must-fix:

- Any path that shows locked content without verification: a thrown error, unknown state, resumed activity, sleep, back/forward cache or another tab (sections 2, 5.2, 5.3).
- A missing or weakened WebAuthn response check. All six in section 5.4 are required, each with a test that fails without it.
- Locked children in the DOM, server HTML or hydration output, unless `keepMounted` is set (section 7).
- `user.id` that is not random, or a reused challenge (section 5.4).
- A system prompt opened without a click, or async work between the click and the WebAuthn call (section 5.4).
- Recovery that unlocks content, or a state with no way back in (section 5.6).
- A public export, option, default or runtime dependency that is not in the spec (section 4).
- An import against `adapters -> ui -> core`, or production code importing `unlockkit/testing`.
- `innerHTML`, `eval`, network requests, or personal data in storage.
- Documentation that claims more protection than section 2 allows.

<!-- agent-engineering-kit:start -->
## Review instructions (Agent Engineering Kit)

Use these when reviewing a change in this repository. The project's own instructions (`AGENTS.md`, `CLAUDE.md`) still apply.

### Report

- Bugs: wrong logic, unhandled edge cases or error paths, race conditions, broken contracts with callers.
- Errors that are swallowed or turned into wrong results: empty catch blocks, ignored return codes, fallbacks that hide a failure.
- Tests weakened to pass: deleted, skipped or loosened tests, removed assertions, snapshots updated without a reason, values hard-coded to satisfy a test.
- New suppressions of type or lint errors (such as `@ts-ignore`, `eslint-disable`, `# noqa`, `# type: ignore`, `nolint`) without a stated reason that holds.
- Security: secrets or credentials in code, input not validated at a boundary, missing authorization checks, user input used unsafely in queries, shell commands, file paths or HTML.
- Changes outside the task: unrelated refactors, renames, reformatting or dependency changes mixed into the diff.
- Placeholders presented as finished: `TODO: implement`, stubs, mock data in production code paths.

### Don't report

- What the project's automated checks already enforce, such as formatting, lint and type errors.
- Style preferences that the surrounding code doesn't already establish.
- Generated files, lockfiles and vendored code.

### Evidence and volume

- Give each finding a `path:line` and say what goes wrong and when. A claim about behavior needs the code that shows it, not a guess from names.
- Lead with the most serious findings, and report at most five minor ones.
<!-- agent-engineering-kit:end -->
