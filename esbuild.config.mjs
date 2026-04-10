import { build } from "esbuild";

await build({
  entryPoints: ["content/content.js"],
  bundle: true,
  outfile: "dist/content/content.js",
  format: "iife",
  target: "chrome110",
  minify: true,
  treeShaking: true,
  sourcemap: true,
});

console.log("Build complete.");
