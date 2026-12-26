import { fileURLToPath } from "node:url";
import { formatDiagnostics, performCompilation, readConfiguration } from "@angular/compiler-cli";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, type Plugin } from "vitest/config";

const path = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url)).replaceAll("\\", "/");

/** Compiles this package ahead of time, as an app does, so tests cover the templates' types too. */
function angular(): Plugin {
  const compiled = new Map<string, string>();
  return {
    name: "angular",
    enforce: "pre",
    buildStart() {
      const { rootNames, options } = readConfiguration(path("tsconfig.json"), {
        noEmit: false,
        // Vite maps the emitted ".js" imports back to these files.
        rewriteRelativeImportExtensions: true,
        inlineSourceMap: true,
        inlineSources: true,
      });
      const { diagnostics } = performCompilation({
        rootNames,
        options,
        emitCallback: ({ program, customTransformers }) =>
          program.emit(
            undefined,
            (_, text, __, ___, sources) => {
              for (const source of sources ?? []) compiled.set(source.fileName, text);
            },
            undefined,
            false,
            customTransformers,
          ),
      });
      if (diagnostics.length > 0) this.error(formatDiagnostics(diagnostics));
    },
    load: (id) => {
      const file = id.split("?")[0] ?? id;
      return file.startsWith(path("src/")) ? compiled.get(file) : undefined;
    },
  };
}

const browserTests = "src/**/*.browser.test.ts";
const shared = {
  plugins: [angular()],
  resolve: {
    alias: [
      { find: /^unlockkit$/, replacement: path("../unlockkit/src/index.ts") },
      { find: /^unlockkit\/internal$/, replacement: path("../unlockkit/src/internal.ts") },
    ],
  },
};

export default defineConfig({
  test: {
    projects: [
      {
        ...shared,
        test: { name: "node", include: ["src/**/*.test.ts"], exclude: [browserTests] },
      },
      {
        ...shared,
        // Named here, because Vite reloads a test when it finds a dependency late.
        optimizeDeps: {
          include: ["@angular/compiler", "@angular/core", "@angular/platform-browser", "zone.js"],
        },
        test: {
          name: "browser",
          include: [browserTests],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
