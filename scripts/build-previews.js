// Draws the template pictures and font names shown in the app, using the real layout engine
// and the real fonts. Run it again after changing a template or the example person.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { exampleContent } from "../web/data/example.js";
import { TEMPLATES, startingDesign } from "../web/data/templates.js";

const { default: init, DuckCvEngine } = await import("../web/vendor/duckcv.js");
await init({ module_or_path: readFileSync("web/vendor/duckcv_bg.wasm") });

const { families } = JSON.parse(readFileSync("assets/fonts/manifest.json", "utf8"));
const engine = new DuckCvEngine();
for (const family of families) {
  for (const [i, file] of family.files.entries()) {
    engine.register_font(`${family.id}/${i}`, family.family, readFileSync(file.path));
  }
}

const browser = await chromium.launch();
const page = await browser.newPage();
const save = async (path, base64) => writeFileSync(path, Buffer.from(base64, "base64"));

mkdirSync("assets/templates", { recursive: true });
for (const { id } of TEMPLATES) {
  const doc = { version: 1, content: exampleContent(), design: startingDesign(id) };
  const { svgs, pageCount, warnings } = JSON.parse(engine.render_preview(JSON.stringify(doc)));
  console.log(`${id}: ${pageCount} page(s)`, warnings.join(" "));
  const webp = await page.evaluate(async (svg) => {
    const image = new Image();
    image.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: 630, height: 891 });
    canvas.getContext("2d").drawImage(image, 0, 0, 630, 891);
    return canvas.toDataURL("image/webp", 0.82).split(",")[1];
  }, svgs[0]);
  await save(`assets/templates/${id}.webp`, webp);
}

mkdirSync("assets/fonts/previews", { recursive: true });
for (const family of families) {
  const data = readFileSync(family.files[0].path).toString("base64");
  const webp = await page.evaluate(
    async ({ data, name }) => {
      const face = new FontFace("Preview", `url(data:font/ttf;base64,${data})`, { weight: "100 900" });
      document.fonts.add(await face.load());
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      const font = "500 38px Preview";
      context.font = font;
      canvas.width = Math.ceil(context.measureText(name).width) + 8;
      canvas.height = 56;
      Object.assign(context, { font, fillStyle: "#fff", textBaseline: "alphabetic" });
      context.fillText(name, 4, 40);
      document.fonts.delete(face);
      return canvas.toDataURL("image/webp", 0.85).split(",")[1];
    },
    { data, name: family.family },
  );
  await save(`assets/fonts/previews/${family.id}.webp`, webp);
}
await browser.close();
