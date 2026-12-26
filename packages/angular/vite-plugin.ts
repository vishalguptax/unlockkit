import { formatDiagnostics, performCompilation, readConfiguration } from "@angular/compiler-cli";
import type { Plugin } from "vitest/config";

/** Compiles a folder ahead of time, as an app does, so tests cover the templates' types too. */
export function angular(tsconfig: string, folder: string): Plugin {
  const compiled = new Map<string, string>();
  return {
    name: "angular",
    enforce: "pre",
    buildStart() {
      const { rootNames, options } = readConfiguration(tsconfig, {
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
      return file.startsWith(folder) ? compiled.get(file) : undefined;
    },
  };
}
