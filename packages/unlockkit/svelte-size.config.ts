// Compiles the published Svelte components as an app would, because size-limit cannot read them.
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [svelte()],
  build: {
    outDir: "node_modules/.svelte-size",
    lib: { entry: "dist/svelte/src/index.js", formats: ["es"], fileName: () => "index.js" },
    rolldownOptions: { external: /^svelte(\/|$)/ },
  },
});
