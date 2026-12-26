export default [
  {
    name: "core with built-in UI",
    path: "packages/unlockkit/dist/index.js",
    limit: "10 kB",
    gzip: true,
  },
  {
    name: "react",
    path: "packages/unlockkit/dist/react.js",
    limit: "10 kB",
    ignore: ["react", "react-dom"],
    gzip: true,
  },
  {
    name: "vue",
    path: "packages/unlockkit/dist/vue.js",
    limit: "10 kB",
    ignore: ["vue"],
    gzip: true,
  },
  {
    name: "svelte",
    path: "packages/unlockkit/node_modules/.svelte-size/index.js",
    limit: "10 kB",
    ignore: ["svelte"],
    gzip: true,
  },
  {
    name: "angular",
    path: "packages/angular/dist/fesm2022/unlockkit-angular.mjs",
    limit: "11 kB",
    ignore: ["@angular/core"],
    // Metadata for Angular's own tests. An app's production build removes it.
    modifyRolldownConfig: (config) => ({
      ...config,
      treeshake: { manualPureFunctions: ["i0.ɵɵngDeclareClassMetadata"] },
    }),
    gzip: true,
  },
];
