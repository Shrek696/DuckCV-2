import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { isAllowed } from "../scripts/notices.js";

test("license expressions are read correctly", () => {
  for (const ok of [
    "MIT",
    "MIT OR GPL-3.0",
    "MIT/Apache-2.0",
    "(MIT OR Apache-2.0) AND Unicode-3.0",
    "Apache-2.0 WITH LLVM-exception OR MIT",
  ])
    assert.ok(isAllowed(ok), ok);
  for (const bad of ["GPL-3.0", "MIT AND GPL-3.0", "(MIT OR Apache-2.0) AND LGPL-2.1", "CC-BY-NC-4.0", ""])
    assert.ok(!isAllowed(bad), bad);
});

test("every included font is the original file and has its license", () => {
  const { families } = JSON.parse(readFileSync("assets/fonts/manifest.json", "utf8"));
  const list = readFileSync("THIRD_PARTY.md", "utf8");
  for (const { family, license, licenseFile, files } of families) {
    assert.equal(license, "OFL-1.1");
    assert.match(readFileSync(licenseFile, "utf8"), /SIL OPEN FONT LICENSE/i, family);
    assert.ok(list.includes(`[${family}]`), family);
    for (const { path, sha256 } of files)
      assert.equal(createHash("sha256").update(readFileSync(path)).digest("hex"), sha256, path);
  }
});

test("every download in the search list has an allowed license and a fixed version", () => {
  const catalog = JSON.parse(readFileSync("web/data/fontsource-catalog.json", "utf8"));
  for (const { id, license, version } of catalog) {
    assert.ok(isAllowed(license), id);
    assert.match(version, /^\d+\.\d+\.\d+$/, id);
    assert.match(id, /^[a-z0-9-]+$/, id);
  }
});

test("AI model files and very large files are not in the repository", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
  for (const file of files) {
    assert.doesNotMatch(file, /\.(onnx|onnx_data|safetensors|gguf|bin)$/, file);
    if (existsSync(file)) assert.ok(statSync(file).size < 25_000_000, file);
  }
});
