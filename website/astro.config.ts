import starlight from "@astrojs/starlight";
import { defineConfig, fontProviders } from "astro/config";
import { GITHUB } from "./src/site.ts";

export default defineConfig({
  site: "https://unlockkit.vishalg.in",
  trailingSlash: "always",
  // The styles are small, and inside the page they do not delay it.
  build: { inlineStylesheets: "always" },
  // WebAuthn accepts `localhost`, but no IP address.
  server: { host: "localhost", port: 4400 },
  // Downloaded while building and served from this site, so visitors never contact Google.
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Hanken Grotesk",
      cssVariable: "--font-text",
      weights: ["400 650"],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
    },
    {
      provider: fontProviders.google(),
      name: "JetBrains Mono",
      cssVariable: "--font-code",
      weights: ["400 500"],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["monospace"],
    },
  ],
  integrations: [
    starlight({
      title: "UnlockKit",
      description: "A lock screen for React, Vue, Svelte and Angular apps.",
      favicon: "/favicon.svg",
      social: [{ icon: "github", label: "GitHub", href: GITHUB }],
      editLink: { baseUrl: `${GITHUB}/edit/main/website/` },
      customCss: ["./src/styles/docs.css"],
      components: {
        Head: "./src/components/Head.astro",
        Footer: "./src/components/Footer.astro",
        SiteTitle: "./src/components/SiteTitle.astro",
      },
      sidebar: [
        { slug: "get-started" },
        { slug: "ai-agents" },
        { label: "Frameworks", items: ["react", "vue", "svelte", "angular"] },
        {
          label: "Examples",
          items: [
            "examples",
            "examples/section",
            "examples/route",
            "examples/whole-app",
            "examples/action",
            "examples/own-ui",
            "examples/idle-timeout",
            "examples/tab-hidden",
            "examples/shared-device",
            "examples/screen-sharing",
          ],
        },
        {
          label: "Guides",
          items: [
            "custom-screen",
            "recovery",
            "accounts",
            "server-rendering",
            "libraries",
            "testing",
          ],
        },
        {
          label: "Learn",
          items: ["fingerprint", "security", "lock-or-login", "webauthn-without-server"],
        },
        { label: "Reference", items: ["reference", "browser-support", "troubleshooting"] },
      ],
    }),
  ],
});
