import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

// SvelteKit's own route announcer has an inline style. Only its hash is allowed, so an inline
// style from UnlockKit would still be reported.
const announcerStyle = "sha256-S8qMpvofolR8Mpjy4kQvEm7m1q8clzU4dfDH0AmvZjo=";

export default defineConfig({
  plugins: [
    sveltekit({
      csp: {
        directives: {
          "script-src": ["self"],
          "style-src": ["self", "unsafe-hashes", announcerStyle],
        },
      },
    }),
  ],
});
