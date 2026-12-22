// License bookkeeping. `notices()` runs in every build: it stops the build if a dependency has a
// license that is not allowed, and writes all license texts to dist/THIRD_PARTY_NOTICES.txt.
// Run this file directly to rewrite THIRD_PARTY.md.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MODEL } from "../web/agent/models.js";

const ALLOWED = new Set([
  "MIT",
  "MIT-0",
  "Apache-2.0",
  "BSD-1-Clause",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "Zlib",
  "0BSD",
  "Unlicense",
  "CC0-1.0",
  "Unicode-3.0",
  "BSL-1.0",
  "OFL-1.1",
  "Ubuntu-font-1.0",
  "NCSA",
]);
const TOOLS = ["duckcv"];

// "MIT OR Apache-2.0": one choice must be allowed. "MIT AND Zlib": all must be allowed.
export function isAllowed(expression) {
  const tokens = expression.replaceAll("/", " OR ").match(/\(|\)|[^\s()]+/g) ?? [];
  let at = 0;
  const either = () => {
    let ok = both();
    while (tokens[at] === "OR") (at++, (ok = both() || ok));
    return ok;
  };
  const both = () => {
    let ok = one();
    while (tokens[at] === "AND") (at++, (ok = one() && ok));
    return ok;
  };
  const one = () => {
    if (tokens[at] === "(") {
      at++;
      const ok = either();
      at++;
      return ok;
    }
    const ok = ALLOWED.has(tokens[at++]);
    if (tokens[at] === "WITH") at += 2; // Exceptions only add rights.
    return ok;
  };
  return either() && at === tokens.length;
}

// Every crate that is compiled into the WebAssembly file, not the ones used only while building.
function crates() {
  const { packages, resolve } = JSON.parse(
    execFileSync(
      "cargo",
      ["metadata", "--format-version", "1", "--filter-platform", "wasm32-unknown-unknown", "--locked"],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    ),
  );
  const nodes = new Map(resolve.nodes.map((node) => [node.id, node]));
  const used = new Set();
  const visit = (id) => {
    if (used.has(id)) return;
    used.add(id);
    for (const dep of nodes.get(id).deps)
      if (dep.dep_kinds.some((k) => k.kind === null || k.kind === "build")) visit(dep.pkg);
  };
  visit(resolve.root);
  return packages
    .filter((p) => used.has(p.id) && !TOOLS.includes(p.name))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

const LICENSE_FILE = /^(licen[cs]es?|copyright|notice|copying|unlicense)([-._]|$)/i;
const licenseFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .filter((f) => f.isFile() && LICENSE_FILE.test(f.name))
    .map((f) => join(dir, f.name));

export function notices() {
  const texts = new Map();
  const add = (text, name) => {
    const key = text.replaceAll("\r\n", "\n").trim();
    texts.set(key, [...(texts.get(key) ?? []), name]);
  };
  for (const file of readdirSync("licenses"))
    add(readFileSync(join("licenses", file), "utf8"), file.replace(/-(LICENSE|NOTICE|ThirdPartyNotices)\.txt$/, ""));
  add(readFileSync("assets/Inter-LICENSE.txt", "utf8"), "Inter (interface font)");
  for (const file of readdirSync("assets/fonts/licenses"))
    add(readFileSync(join("assets/fonts/licenses", file), "utf8"), file.replace("-OFL.txt", " (font)"));

  const withoutFile = [];
  for (const crate of crates()) {
    if (!crate.license || !isAllowed(crate.license))
      throw new Error(`License not allowed: ${crate.name} ${crate.license}`);
    const files = licenseFiles(dirname(crate.manifest_path));
    for (const file of files) add(readFileSync(file, "utf8"), `${crate.name} ${crate.version}`);
    if (!files.length)
      withoutFile.push(
        `${crate.name} ${crate.version} (${crate.license}) by ${crate.authors.map((a) => a.replace(/ *<.*>/, "")).join(", ") || "its contributors"}, ${crate.repository ?? `https://crates.io/crates/${crate.name}`}`,
      );
  }
  const line = `\n\n${"=".repeat(72)}\n\n`;
  const parts = [
    "Third-party software and fonts in DuckCV\nSources are listed in THIRD_PARTY.md.",
    `These crates are published without a license file. Their license names are given here, and the texts of those licenses are included below.\n\n${withoutFile.join("\n")}`,
    ...[...texts].map(([text, names]) => `${names.join(", ")}\n\n${text}`),
  ];
  writeFileSync("dist/THIRD_PARTY_NOTICES.txt", `${parts.join(line)}\n`);
  return withoutFile;
}

function writeThirdParty() {
  const { families, sourceCommit } = JSON.parse(readFileSync("assets/fonts/manifest.json", "utf8"));
  const npm = JSON.parse(readFileSync("package-lock.json", "utf8")).packages;
  const row = (...cells) => `| ${cells.join(" | ")} |`;
  const npmRow = (name, use) =>
    row(
      `[${name}](https://www.npmjs.com/package/${name})`,
      npm[`node_modules/${name}`].version,
      npm[`node_modules/${name}`].license,
      use,
    );
  const text = `# Third-party work in DuckCV

DuckCV's own code, text, icons and CV templates are original and use the [MIT License](LICENSE).
Everything else is listed here with its source and license. The full license texts are in
[licenses](licenses), [assets/fonts/licenses](assets/fonts/licenses) and, for the Rust crates, in
\`THIRD_PARTY_NOTICES.txt\` on the [website](https://shrek696.github.io/DuckCV-2/THIRD_PARTY_NOTICES.txt).

This file is written by \`node scripts/notices.js\`. None of these projects endorse DuckCV.

## Included fonts

Copied unchanged from [google/fonts](https://github.com/google/fonts/tree/${sourceCommit}) at commit \`${sourceCommit.slice(0, 12)}\`.

| Font | License | Copyright |
| --- | --- | --- |
${families.map((f) => row(`[${f.family}](${f.upstreamUrl})`, `[OFL-1.1](${f.licenseFile.slice(2)})`, f.copyright)).join("\n")}

The interface uses [Inter](https://github.com/rsms/inter), [OFL-1.1](assets/Inter-LICENSE.txt).

## Fonts you can download

The search list holds open fonts from [Fontsource](https://fontsource.org/) with an OFL-1.1, Apache-2.0,
MIT, CC0-1.0 or Unlicense license. DuckCV does not include these files. The license is shown next to each font.

## AI model

| Model | Source | License |
| --- | --- | --- |
| ${MODEL.name} by Qwen, in ONNX format | [${MODEL.repo}](https://huggingface.co/${MODEL.repo}/tree/${MODEL.revision}) | [${MODEL.license}](https://huggingface.co/Qwen/Qwen3.5-0.8B/blob/main/LICENSE) |

The model is not in this repository or on the website. Your browser gets it from Hugging Face if you press Download model.

## JavaScript on the website

| Package | Version | License | Used for |
| --- | --- | --- | --- |
${[
  npmRow("@huggingface/transformers", "Running the AI model"),
  npmRow("@huggingface/jinja", "Part of Transformers.js"),
  npmRow("@huggingface/tokenizers", "Part of Transformers.js"),
  npmRow("onnxruntime-web", "Running the AI model"),
  npmRow("onnxruntime-common", "Part of ONNX Runtime"),
].join("\n")}

## JavaScript for development only

| Package | Version | License | Used for |
| --- | --- | --- | --- |
${[npmRow("playwright", "Browser tests"), npmRow("pdfjs-dist", "Reading PDFs in tests"), npmRow("prettier", "Code format")].join("\n")}

## Rust crates in the layout engine

The most important one is [Typst](https://github.com/typst/typst) (Apache-2.0), which does all page layout and makes the PDF.

<details>
<summary>All ${crates().length} crates</summary>

| Crate | Version | License |
| --- | --- | --- |
${crates()
  .map((c) => row(`[${c.name}](${c.repository ?? `https://crates.io/crates/${c.name}`})`, c.version, c.license))
  .join("\n")}

</details>
`;
  writeFileSync("THIRD_PARTY.md", text);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!existsSync("dist")) execFileSync("node", ["-e", "require('node:fs').mkdirSync('dist')"]);
  writeThirdParty();
  console.log("Crates without a license file:\n" + notices().join("\n"));
}
