// These only catch accidents, such as a bundled dependency. The README and the home page name the real
// size (10 kB, Angular 11 kB), so update them when a bundle grows past it.
export default [
  {
    name: "core with built-in UI",
    path: "packages/unlockkit/dist/index.js",
    limit: "20 kB",
    gzip: true,
  },
  {
    name: "react",
    path: "packages/unlockkit/dist/react.js",
    limit: "20 kB",
    ignore: ["react", "react-dom"],
    gzip: true,
  },
  {
    name: "vue",
    path: "packages/unlockkit/dist/vue.js",
    limit: "20 kB",
    ignore: ["vue"],
    gzip: true,
  },
  {
    name: "svelte",
    path: "packages/unlockkit/node_modules/.svelte-size/index.js",
    limit: "20 kB",
    ignore: ["svelte"],
    gzip: true,
  },
  {
    name: "angular",
    path: "packages/angular/dist/fesm2022/unlockkit-angular.mjs",
    limit: "20 kB",
    ignore: ["@angular/core"],
    // Metadata for Angular's own tests. An app's production build removes it.
    modifyRolldownConfig: (config) => ({
      ...config,
      treeshake: { manualPureFunctions: ["i0.ɵɵngDeclareClassMetadata"] },
    }),
    gzip: true,
  },
];
