import { writeFile } from "node:fs/promises";
import { defineConfig } from "tsdown";
import { css } from "./src/ui/styles.ts";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    internal: "src/internal.ts",
    react: "src/react/index.tsx",
    // The Svelte components are published as source and use this file. It is not a public export.
    "svelte/shared": "src/svelte/shared.ts",
    testing: "src/testing/index.ts",
    vue: "src/vue/index.ts",
  },
  format: "esm",
  // Not "browser": that would replace `process.env.NODE_ENV` here, before the app is built.
  platform: "neutral",
  target: "es2022",
  dts: true,
  sourcemap: true,
  hooks: {
    // The same rules as a file, for apps that prefer an import.
    "build:done": () => writeFile("dist/styles.css", css.trimStart()),
  },
});
