// Builds the landing page demo with the packages from this repository and serves it.
// Run `pnpm build` first, then `node website/preview.mjs`.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const root = import.meta.dirname;
const packageDir = `${root}/../packages/unlockkit`;
const require = createRequire(`${packageDir}/package.json`);
const { build, preview } = await import(pathToFileURL(require.resolve("vite")).href);
const config = {
  root,
  configFile: false,
  logLevel: "warn",
  resolve: {
    alias: [
      { find: /^unlockkit\/(\w+)$/, replacement: `${packageDir}/dist/$1.js` },
      { find: /^(react|react-dom)(?=\/|$)/, replacement: `${packageDir}/node_modules/$1` },
    ],
  },
  build: { target: "es2022", emptyOutDir: true },
  // WebAuthn accepts `localhost`, but no IP address.
  preview: { host: "localhost", port: 4400, strictPort: true },
};

await build(config);
if (!process.argv.includes("--build")) (await preview(config)).printUrls();
