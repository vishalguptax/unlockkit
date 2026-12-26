// Fails when a built page has a broken internal link, no description, or a repeated title.
import { existsSync, globSync, readFileSync } from "node:fs";
import { join } from "node:path";

const BASE = "/unlockkit/";
const dist = join(import.meta.dirname, "../dist");
const pages = new Map(
  globSync("**/*.html", { cwd: dist }).map((file) => [
    `${BASE}${file.replaceAll("\\", "/").replace(/index\.html$/, "")}`,
    readFileSync(join(dist, file), "utf8"),
  ]),
);
const problems = [];
const titles = new Map();

for (const [path, html] of pages) {
  if (path.endsWith("404.html")) continue;
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
  if (!title) problems.push(`${path} has no title`);
  if (titles.has(title)) problems.push(`${path} has the same title as ${titles.get(title)}`);
  titles.set(title, path);
  if (description.length < 60 || description.length > 170) {
    problems.push(`${path} has a description of ${description.length} characters, not 60 to 170`);
  }
  for (const [, link] of html.matchAll(/<(?:a|link|script|img)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) {
    const url = new URL(link.replaceAll("&amp;", "&"), `https://site.example${path}`);
    if (url.host !== "site.example") continue;
    const target = pages.get(url.pathname);
    const file = join(dist, decodeURI(url.pathname).replace(BASE, ""));
    if (!url.pathname.startsWith(BASE) || (!target && !existsSync(file))) {
      problems.push(`${path} links to ${link}, which does not exist`);
    } else if (
      target &&
      url.hash &&
      !target.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`)
    ) {
      problems.push(`${path} links to ${link}, which has no such heading`);
    }
  }
}

// The code in the READMEs is code that `examples.test.ts` runs.
const root = join(import.meta.dirname, "../..");
const examples = globSync("examples/*/*.*", { cwd: join(import.meta.dirname, "..") }).map((file) =>
  readFileSync(join(import.meta.dirname, "..", file), "utf8").replaceAll("\r\n", "\n"),
);
for (const file of ["README.md", "packages/angular/README.md"]) {
  const readme = readFileSync(join(root, file), "utf8").replaceAll("\r\n", "\n");
  for (const [, code] of readme.matchAll(/```tsx?\n([\s\S]*?)```/g)) {
    if (!examples.includes(code)) problems.push(`${file} has code that no example runs:\n${code}`);
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${pages.size} pages: links, titles and descriptions are fine`);
