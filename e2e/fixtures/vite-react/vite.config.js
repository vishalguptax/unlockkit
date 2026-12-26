import { defineConfig } from "vite";

export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  build: { rolldownOptions: { input: ["index.html", "core.html"] } },
  preview: {
    host: "localhost",
    headers: { "Content-Security-Policy": "default-src 'self'; style-src 'self'" },
  },
});
