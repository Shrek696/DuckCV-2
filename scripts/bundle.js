// Collects the website in dist/. Nothing is bundled or minified: the files are the source files.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { notices } from "./notices.js";

// Transformers.js and ONNX Runtime are served from this site, so no CDN is contacted.
const vendor = "web/vendor";
cpSync("node_modules/@huggingface/transformers/dist/transformers.min.js", `${vendor}/transformers.min.js`);
for (const file of ["ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"]) {
  cpSync(`node_modules/onnxruntime-web/dist/${file}`, `${vendor}/${file}`);
}

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
for (const name of ["index.html", "404.html", "assets", "web", "docs/screenshots", "LICENSE", "THIRD_PARTY.md"]) {
  cpSync(name, `dist/${name}`, { recursive: true });
}
notices();
writeFileSync("dist/.nojekyll", "");
console.log("The website is ready in dist/.");
