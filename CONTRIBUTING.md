# Contributing

Open an issue before a larger change. [docs/SPEC.md](docs/SPEC.md) says what UnlockKit does and what it leaves out on purpose, and [docs/adr](docs/adr) says why.

## Start

You need [pnpm](https://pnpm.io). It downloads the right Node.js version by itself.

```sh
pnpm install
pnpm build
pnpm test
```

| Command                       | What it does                                                         |
| ----------------------------- | -------------------------------------------------------------------- |
| `pnpm format`                 | Formats and fixes                                                    |
| `pnpm lint`, `pnpm typecheck` | Checks code and types                                                |
| `pnpm test`                   | Unit and browser tests                                               |
| `pnpm check:package`          | Checks the built packages and their size                             |
| `pnpm test:e2e`               | Runs the packed package in real apps                                 |
| `pnpm check:site`             | Runs every documentation example, then builds and checks the website |

## Rules

- Content stays hidden on any error or unknown state. A change to locking needs a test that fails without it.
- All four frameworks behave the same. Shared behaviour is tested in `packages/unlockkit/test/adapter-behaviour.ts`.
- No runtime dependencies.
- For a change that users notice, run `pnpm changeset` and describe it in one sentence.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org).
- Documentation: see [website/WRITING.md](website/WRITING.md).

## Release

For the maintainer:

1. In a pull request, run `pnpm changeset version`. It sets the new version and writes the changelogs.
2. Merge it into `main`. GitHub runs all checks, publishes both packages to npm, and creates the tag and the GitHub release. Merges without a new version publish nothing.

Nobody needs an npm token: each package names `release.yml` and the environment `npm` as its [trusted publisher](https://docs.npmjs.com/trusted-publishers).
