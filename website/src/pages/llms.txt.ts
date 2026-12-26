import { getCollection } from "astro:content";
import type { APIRoute } from "astro";

const INTRO = `# UnlockKit

> A lock screen for React, Vue, Svelte and Angular apps, using Face ID, Touch ID, Windows Hello or the device PIN. It hides content on the screen. It is not authentication.

- Install \`unlockkit\`. For Angular, also install \`@unlockkit/angular\`.
- Import from \`unlockkit/react\`, \`unlockkit/vue\`, \`unlockkit/svelte\` or \`@unlockkit/angular\`.
- Load private data inside the lock, not above it.
- Always set \`onRecover\`, so that people who cannot unlock reach the normal login.
- Start with "Get started", then read the page for the framework. "Reference" has every option and type.`;

/** What most readers need comes first. */
const FIRST = ["get-started", "reference", "react", "vue", "svelte", "angular"];

export const GET: APIRoute = async ({ site }) => {
  const base = new URL(import.meta.env.BASE_URL.replace(/\/?$/, "/"), site).href;
  const pages = await getCollection("docs");
  const list = (isFirst: boolean) =>
    pages
      .filter(({ id }) => FIRST.includes(id) === isFirst)
      .sort((a, b) => FIRST.indexOf(a.id) - FIRST.indexOf(b.id))
      .map(({ id, data }) => `- [${data.title}](${base}${id}.md): ${data.description}`)
      .join("\n");
  return new Response(`${INTRO}\n\n## Start here\n\n${list(true)}\n\n## More\n\n${list(false)}\n`);
};
