# Writing for this website

Read `src/content/docs/examples/idle-timeout.mdx`, `src/content/docs/get-started.mdx` and `examples/idle-timeout/` first. New pages copy their shape.

## Words

- Write for a developer who searched, landed here and wants it working in five minutes. Say what it does in the first sentence.
- Short sentences, everyday words, "you". No selling, no exclamation marks, no emoji.
- Headings say what the reader gets. Two to five sections on a page.
- `title`: the thing people search for, at most 60 characters with " | UnlockKit". `description`: 60 to 170 characters, one or two true sentences. Set `sidebar.label` when the title is long.
- Every page ends with "Related": two or three links.

## Truth

- `docs/SPEC.md` and the code in `packages/` decide what is true. Check each claim there. If they disagree, report it.
- UnlockKit hides the screen. Never call it login, authentication, encryption or secure storage, and never say it stops someone with developer tools.
- Claim no tested device, browser version, rating or number that is not recorded in the repository.

## Code

- Whole files live in `examples/<name>/`: `react.tsx`, `vue.vue`, `svelte.svelte`, `angular.ts` and `check.ts`. The page shows them with `<Example name="..." />`, and `examples.test.ts` runs the same check against all four.
- `check.ts` proves the point of the example, including what must stay hidden. Test with `pnpm exec vitest run -t "<name>"`.
- React and Angular export `App`. Angular can also export `appConfig` for `bootstrapApplication`.
- Show the smallest code that is honest. Handle a `false` from `confirm()`.
- A short snippet in Markdown is fine for one option or for a framework's own file, such as a Next.js page. Nothing checks it, so copy its API from the spec and the framework's current documentation.

## Demos

- `<Demo name="..." hint="..." />` runs that example's `react.tsx`. Add a `demo.tsx` beside it only when the example would take too long to watch.
- One demo on a page, because all locks on a page share one state. Demos never open a real device prompt.

## Links

Relative, with a slash at the end: `../recovery/`. `pnpm check:site` finds broken ones, long descriptions and repeated titles.
