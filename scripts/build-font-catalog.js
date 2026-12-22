import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const BUNDLED_FAMILIES = [
  { id: "inter", dir: "inter" },
  { id: "plus-jakarta-sans", dir: "plusjakartasans" },
  { id: "dm-sans", dir: "dmsans" },
  { id: "work-sans", dir: "worksans" },
  { id: "public-sans", dir: "publicsans" },
  { id: "source-sans-3", dir: "sourcesans3" },
  { id: "ibm-plex-sans", dir: "ibmplexsans" },
  { id: "fira-sans", dir: "firasans" },
  { id: "rubik", dir: "rubik" },
  { id: "manrope", dir: "manrope" },
  { id: "outfit", dir: "outfit" },
  { id: "space-grotesk", dir: "spacegrotesk" },
  { id: "raleway", dir: "raleway" },
  { id: "nunito-sans", dir: "nunitosans" },
  { id: "karla", dir: "karla" },
  { id: "cabin", dir: "cabin" },
  { id: "archivo", dir: "archivo" },
  { id: "barlow", dir: "barlow" },
  { id: "albert-sans", dir: "albertsans" },
  { id: "source-serif-4", dir: "sourceserif4" },
  { id: "ibm-plex-serif", dir: "ibmplexserif" },
  { id: "libre-baskerville", dir: "librebaskerville" },
  { id: "merriweather", dir: "merriweather" },
  { id: "eb-garamond", dir: "ebgaramond" },
  { id: "cormorant-garamond", dir: "cormorantgaramond" },
  { id: "lora", dir: "lora" },
  { id: "crimson-pro", dir: "crimsonpro" },
  { id: "bitter", dir: "bitter" },
  { id: "zilla-slab", dir: "zillaslab" },
  { id: "jetbrains-mono", dir: "jetbrainsmono" },
];

const ALLOWED_LICENSES = new Set(["OFL-1.1", "Apache-2.0", "MIT", "mit", "CC0-1.0", "Unlicense"]);

async function fetchJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "DuckCV-FontBuilder" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchBytes(url) {
  const res = await fetch(url, { headers: { "User-Agent": "DuckCV-FontBuilder" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

function parseMetadataPb(pb) {
  const topName = (pb.match(/^name:\s*"([^"]+)"/m) || [])[1] || "";
  const designer = (pb.match(/^designer:\s*"([^"]+)"/m) || [])[1] || "";
  const categoryRaw = (pb.match(/^category:\s*"([^"]+)"/m) || [])[1] || "SANS_SERIF";
  const category = categoryRaw === "SERIF" ? "serif" : categoryRaw === "MONOSPACE" ? "monospace" : "sans-serif";
  const blocks = [...pb.matchAll(/fonts\s*\{([\s\S]*?)\}/g)].map((m) => m[1]);
  const fonts = blocks.map((b) => ({
    style: (b.match(/style:\s*"([^"]+)"/) || [])[1] || "normal",
    weight: Number((b.match(/weight:\s*(\d+)/) || [])[1] || 400),
    filename: (b.match(/filename:\s*"([^"]+)"/) || [])[1] || "",
    copyright: (b.match(/copyright:\s*"([^"]+)"/) || [])[1] || "",
  }));
  return { family: topName, designer, category, fonts };
}

function pickFontFiles(fonts) {
  const byFile = new Map();
  for (const f of fonts) {
    if (!f.filename) continue;
    if (!byFile.has(f.filename)) byFile.set(f.filename, []);
    byFile.get(f.filename).push(f);
  }
  // If variable font (multiple weights share one filename or filename contains [), keep 1 upright + 1 italic
  const chosen = [];
  const uprightVar = [...byFile.entries()].find(
    ([fn, list]) => list[0].style === "normal" && (fn.includes("[") || list.length > 1),
  );
  const italicVar = [...byFile.entries()].find(
    ([fn, list]) => list[0].style === "italic" && (fn.includes("[") || list.length > 1),
  );
  if (uprightVar) {
    chosen.push({ remote: uprightVar[0], local: "upright.ttf", variable: true, style: "normal" });
    if (italicVar) {
      chosen.push({ remote: italicVar[0], local: "italic.ttf", variable: true, style: "italic" });
    }
    return chosen;
  }
  // Static font: pick 400 normal, 400 italic, 600/700 normal, 700 italic
  const want = [
    { style: "normal", weights: [400], local: "regular.ttf" },
    { style: "italic", weights: [400], local: "italic.ttf" },
    { style: "normal", weights: [700, 600, 500], local: "bold.ttf" },
    { style: "italic", weights: [700, 600], local: "bold-italic.ttf" },
  ];
  for (const w of want) {
    let match = null;
    for (const wt of w.weights) {
      match = fonts.find((f) => f.style === w.style && f.weight === wt);
      if (match) break;
    }
    if (match && !chosen.some((c) => c.remote === match.filename)) {
      chosen.push({
        remote: match.filename,
        local: w.local,
        variable: false,
        style: match.style,
        weight: match.weight,
      });
    }
  }
  return chosen;
}

async function buildBundled() {
  const commitInfo = await fetchJson("https://api.github.com/repos/google/fonts/commits/main");
  const commitSha = commitInfo.sha;
  console.log("Pinned google/fonts commit:", commitSha);

  mkdirSync("assets/fonts/licenses", { recursive: true });

  const manifest = {
    sourceRepo: "https://github.com/google/fonts",
    sourceCommit: commitSha,
    families: [],
  };

  let totalBytes = 0;
  // Fetch in batches of 6
  for (let i = 0; i < BUNDLED_FAMILIES.length; i += 6) {
    const batch = BUNDLED_FAMILIES.slice(i, i + 6);
    const results = await Promise.all(
      batch.map(async ({ id, dir }) => {
        const baseRaw = `https://raw.githubusercontent.com/google/fonts/${commitSha}/ofl/${dir}`;
        const pbBuf = await fetchBytes(`${baseRaw}/METADATA.pb`);
        const oflBuf = await fetchBytes(`${baseRaw}/OFL.txt`);
        const meta = parseMetadataPb(pbBuf.toString("utf8"));
        const licensePath = `assets/fonts/licenses/${id}-OFL.txt`;
        writeFileSync(licensePath, oflBuf);

        const filesToFetch = pickFontFiles(meta.fonts);
        if (!filesToFetch.length) throw new Error(`No font files matched for ${id}`);
        const famDir = join("assets/fonts", id);
        mkdirSync(famDir, { recursive: true });

        const savedFiles = [];
        for (const item of filesToFetch) {
          const encoded = encodeURIComponent(item.remote);
          const fontBuf = await fetchBytes(`${baseRaw}/${encoded}`);
          const outPath = `assets/fonts/${id}/${item.local}`;
          writeFileSync(outPath, fontBuf);
          const sha256 = createHash("sha256").update(fontBuf).digest("hex");
          totalBytes += fontBuf.length;
          savedFiles.push({
            path: `./${outPath}`,
            style: item.style,
            weight: item.weight || "100 900",
            variable: item.variable,
            bytes: fontBuf.length,
            sha256,
          });
        }
        return {
          id,
          family: meta.family,
          category: meta.category,
          designer: meta.designer,
          copyright: meta.fonts[0]?.copyright || "",
          license: "OFL-1.1",
          licenseFile: `./${licensePath}`,
          upstreamUrl: `https://github.com/google/fonts/tree/${commitSha}/ofl/${dir}`,
          files: savedFiles,
        };
      }),
    );
    manifest.families.push(...results);
    console.log(`Fetched ${manifest.families.length}/${BUNDLED_FAMILIES.length} bundled families...`);
  }

  writeFileSync("assets/fonts/manifest.json", JSON.stringify(manifest, null, 2) + "\n");
  console.log(`Bundled 30 families total size: ${(totalBytes / 1048576).toFixed(2)} MiB`);
}

// Offline search index. Every entry is pinned to one published Fontsource version,
// so the same file is downloaded every time.
async function buildCatalog() {
  const bundledIds = new Set(BUNDLED_FAMILIES.map((f) => f.id));
  const candidates = (await fetchJson("https://api.fontsource.org/v1/fonts")).filter(
    (f) =>
      ALLOWED_LICENSES.has(f.license) &&
      f.subsets?.includes("latin") &&
      f.weights?.includes(400) &&
      f.styles?.includes("normal") &&
      !["icons", "other"].includes(f.category) &&
      !bundledIds.has(f.id),
  );

  const catalog = [];
  const queue = [...candidates];
  const worker = async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const { latest } = await fetchJson(`https://api.fontsource.org/v1/version/${f.id}`);
      if (!/^\d+\.\d+\.\d+$/.test(latest || "")) continue;
      catalog.push({
        id: f.id,
        family: f.family,
        category: f.category,
        license: f.license === "mit" ? "MIT" : f.license,
        version: latest,
        bold: f.weights.includes(700),
        italic: f.styles.includes("italic"),
        latinExt: f.subsets.includes("latin-ext"),
      });
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
  catalog.sort((a, b) => a.family.localeCompare(b.family, "en"));

  mkdirSync("web/data", { recursive: true });
  writeFileSync("web/data/fontsource-catalog.json", `[\n${catalog.map((f) => JSON.stringify(f)).join(",\n")}\n]\n`);
  console.log(`Wrote ${catalog.length} open-license families to the search index.`);
}

// Usage: node scripts/build-font-catalog.js [bundled|catalog]
const only = process.argv[2];
if (only !== "catalog") await buildBundled();
if (only !== "bundled") await buildCatalog();
