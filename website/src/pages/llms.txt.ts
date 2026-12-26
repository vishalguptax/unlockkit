import { getCollection } from "astro:content";
import type { APIRoute } from "astro";

export const GET: APIRoute = async ({ site }) => {
  const base = new URL(import.meta.env.BASE_URL.replace(/\/?$/, "/"), site).href;
  const pages = (await getCollection("docs")).map(
    ({ id, data }) => `- [${data.title}](${base}${id}.md): ${data.description}`,
  );
  return new Response(
    `# UnlockKit\n\n> A lock screen for React, Vue, Svelte and Angular apps, using Face ID, Touch ID, Windows Hello or the device PIN. It hides content on the screen. It is not authentication.\n\n${pages.join("\n")}\n`,
  );
};
