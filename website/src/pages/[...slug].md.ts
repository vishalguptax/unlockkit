// Each page as plain Markdown, for AI tools: /examples/action/ is also /examples/action.md.

import { type CollectionEntry, getCollection } from "astro:content";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { APIRoute, GetStaticPaths } from "astro";

const FILES = ["react.tsx", "vue.vue", "svelte.svelte", "angular.ts"];

const block = (file: string): string =>
  `\`\`\`${file.split(".").at(-1)}\n${readFileSync(join("examples", file), "utf8").trim()}\n\`\`\``;

const example = (name: string, only?: string): string =>
  FILES.filter((file) => !only || file.startsWith(only))
    .flatMap((file) => [
      file,
      ...readdirSync(join("examples", name)).filter(
        (part) => /^[A-Z]/.test(part) && part.endsWith(file.slice(file.indexOf("."))),
      ),
    ])
    .map((file) => block(`${name}/${file}`))
    .join("\n\n");

export const getStaticPaths = (async () =>
  (await getCollection("docs")).map((entry) => ({
    params: { slug: entry.id },
    props: { entry },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ entry: CollectionEntry<"docs"> }> = ({ props: { entry } }) => {
  const body = (entry.body ?? "")
    // Only the page's own imports, not those in its code samples.
    .replace(/^\s*(?:import .*;\s*)+/, "")
    .replace(/<Example\b[^>]*?name="([^"]+)"[^>]*>/g, (tag, name) =>
      example(name, tag.match(/only="([^"]+)"/)?.[1]),
    )
    .replace(/<Source\b[^>]*?file="([^"]+)"[^>]*>/g, (_, file: string) => block(file))
    .replace(/<TabItem\b[^>]*label="([^"]+)"[^>]*>/g, "$1:")
    .replace(/^\s*<\/?(?:Demo|Tabs|TabItem|Steps|details|summary)\b[^>]*>\n?/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return new Response(`# ${entry.data.title}\n\n${entry.data.description}\n\n${body}\n`, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
