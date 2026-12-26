# Plan 003: website, documentation and search

Status: waiting for the owner's approval, together with the landing page demo in `website/` (`pnpm build`, then `node website/preview.mjs`).

## Landing page

The owner named dockito.ai as the reference. What we take from it: one short sentence and one large picture of the product on each screen, a calm dark background, a wide layout, and scrolling that moves the story. Ours is about eight screens, theirs is over forty.

1. What it is, the install command, and an example account that really locks after 12 seconds or on a click. Its button shows `confirm()`.
2. One app window that stays while the lock moves: a number, a page, the whole app, a function, walking away. One line of code each.
3. "Gone, not blurred": the screen and its source, locking together.
4. Code for the four frameworks, four facts, and one line on what it is not.

Everything else is in the documentation: custom screens, themes, options, recovery, testing and the longer examples. Each screen has one faint drawing behind it: dots that ripple when the demo locks, a fingerprint that lights up while scrolling, characters that leave when the page locks, keyholes, and a wordmark with a keyhole for its "o". Dark first, with a light switch. Blue is only for the lock itself and what is active. Motion stops for people who ask for less of it. No animation library.

## Goal

One website with a landing page and the documentation. A developer who searches for a lock screen for their framework finds it, tries the real lock, and has it working in their app from one page.

## How it is built

| Part | Choice | Why |
|---|---|---|
| Site generator | Astro with Starlight, versions pinned | Gives search, sidebar, sitemap, dark mode and framework tabs that remember the choice. Writing this ourselves adds upkeep and no value |
| Landing page | Our own design, as in the demo | A template would look like every other docs site |
| Docs look | Starlight with the landing page's colours and fonts, few overrides | Overrides can break on upgrades |
| Hosting | GitHub Pages, deployed by GitHub Actions | Free. Needs a public repository |
| Demos | The real package. A labelled simulation where a device has no unlock | One live lock per page, because all locks on a page share one state |
| Angular demo | Code, plus a runnable example in the repository | The only Astro integration is community-made |
| Extra tools | `astro-og-canvas` for link preview images. No analytics | Fits a privacy tool |

Fonts will be served from the site itself. The demo loads them from Google.

## Pages at launch

1. Home
2. Get started, with framework tabs
3. React and Next.js; Vue and Nuxt; Svelte and SvelteKit; Angular. Each with its own examples, server rendering notes and mistakes to avoid
4. Examples: one number, a section, a route in each router, the whole app, a function, idle timeout, lock when the tab is hidden, shared tablet, screen sharing. Each can be run
   Guides: lock after inactivity; ask before an action; recovery and login; custom screens and themes; testing
5. Learn: Face ID in a web app, login or lock; WebAuthn without a server
6. What it protects, and what it does not
7. Reference: `Lock`, `LockConfig`, `useLock`, `confirm`, errors
8. Browser and device support, tested results only

Copy-paste lock screens (plain CSS, Tailwind, shadcn style) go in the custom screens guide. Later: comparison page, installed web apps (after a real iPhone test), a shadcn registry.

## Search

Research found that few people search for this exact product, and many search for its neighbours. The packages found for "react lock screen" date from 2016 to 2020, and no Svelte lock screen was found. Search volumes and Google positions could not be measured.

| Page | Phrases |
|---|---|
| Home | web app lock, app lock for web apps, lock screen for web app |
| React | react lock screen, lock screen react, react app lock |
| Vue | vue lock screen, nuxt lock screen |
| Svelte | svelte lock screen, sveltekit lock screen |
| Angular | angular lock screen, angular app lock |
| Lock after inactivity | react idle timer lock, session timeout in react js, angular idle timeout |
| Login or lock | face id web app, fingerprint web application, pwa biometric authentication |
| WebAuthn without a server | webauthn without server, local webauthn |
| Ask before an action | confirm before delete react |

- Every page: one clear title and description, a canonical address, a link preview image, breadcrumbs as structured data, a Markdown copy for AI tools, and fast loading (LCP under 2.5 s, CLS under 0.1).
- npm: "App lock and lock screen for web apps. Unlock with Face ID, Touch ID, Windows Hello or device PIN. For React, Vue, Svelte and Angular." New packages can take two weeks to appear in npm search.
- GitHub: the same description, 20 topics, and a README that starts with the lock in action.
- After launch: Google Search Console, Context7, and honest posts where developers ask this question.
- No near-copy pages, invented ratings or claims of login security. Google treats the first two as spam, and the third is untrue.

No one can promise a position in Google. The framework phrases have weak competition, so they are the realistic first wins.

## Checks before it goes live

- Every example is compiled and run in a test
- No serious axe findings, in light and dark, on phone and desktop
- No broken links; Lighthouse 95 or more for speed, accessibility and search
- Every number on the site comes from a recorded result

## Order

1. Site skeleton, shared design, deployment kept off
2. Get started, the four framework pages, tested examples
3. Guides, learn pages, reference, limits
4. README, SECURITY.md, CONTRIBUTING.md, device matrix
5. Search data, preview images, final checks, then the owner turns it on

## Owner decisions

1. Approve the design and this plan
2. Address: `vishalguptax.github.io/unlockkit` is free. An own domain costs money, but Google then shows the site's name, and moving later breaks links. Recommended: decide before launch
3. Make the repository public at launch. Free GitHub Pages needs it
4. Extra npm keywords beyond the spec: `screen-lock`, `lockscreen`, `idle-timeout`, `inactivity`, `fingerprint`, `privacy`, `pwa`, `angular`
