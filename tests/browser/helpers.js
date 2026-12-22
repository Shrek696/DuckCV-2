// Shared setup for the browser tests: a local server, one browser and a log of every request.
import assert from "node:assert/strict";
import * as playwright from "playwright";
import { serve } from "../../scripts/serve.js";

export { assert };

export async function openApp({
  browserName = process.env.BROWSER || "chromium",
  viewport = { width: 1440, height: 900 },
  launch = {},
  root = process.env.SITE_ROOT || ".",
} = {}) {
  const server = await serve(root);
  const browser = await playwright[browserName].launch(launch);
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const external = [];
  const problems = [];
  context.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(server.url) && !/^(blob|data):/.test(url)) external.push(`${request.method()} ${url}`);
  });
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || /content security policy/i.test(message.text())) problems.push(message.text());
  });
  await page.goto(server.url);
  await ready(page);
  return {
    page,
    context,
    external,
    problems,
    url: server.url,
    async close() {
      await browser.close();
      server.close();
    },
  };
}

export const ready = (page) => page.waitForSelector("html[data-ready]");

export async function pickTemplate(page, name, { empty = false } = {}) {
  if (empty) await page.getByLabel("Empty CV").check();
  await page.locator(".sheet", { hasText: name }).first().click();
  await settled(page);
}

// Wait until the preview shows the newest version.
export async function settled(page) {
  await page.waitForTimeout(250);
  await page.waitForFunction(
    () =>
      document.querySelector(".pages img") && document.querySelector(".stage").getAttribute("aria-busy") === "false",
  );
}

export async function openSection(page, name) {
  const toggle = page.locator(".section-toggle", { hasText: name }).first();
  if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
  return page.locator(".section", { has: page.locator(".section-toggle", { hasText: name }) }).first();
}

export async function download(page, action) {
  const [file] = await Promise.all([page.waitForEvent("download"), action()]);
  const chunks = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  return { name: file.suggestedFilename(), bytes: Buffer.concat(chunks) };
}

export async function chooseFile(page, action, files) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), action()]);
  await chooser.setFiles(files);
}

// Read a PDF the way another program would.
export async function readPdf(bytes) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const pages = [];
  const sizes = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    sizes.push(page.view.slice(2).map(Math.round));
    const { items } = await page.getTextContent();
    pages.push(items.map((item) => item.str + (item.hasEOL ? "\n" : "")).join(""));
  }
  const raw = Buffer.from(bytes).toString("latin1");
  return {
    pages,
    sizes,
    text: pages.join("\n").replaceAll("\u200b", ""),
    tagged: /\/MarkInfo ?<<[^>]*\/Marked true/.test(raw) && raw.includes("/StructTreeRoot"),
    embeddedFonts: (raw.match(/\/FontFile[23]?\b/g) ?? []).length,
  };
}

export async function run(name, tests) {
  let failed = 0;
  const only = process.argv[2];
  for (const [title, test] of Object.entries(tests)) {
    if (only && !title.includes(only)) continue;
    const started = Date.now();
    try {
      await test();
      console.log(`PASS ${name}: ${title} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
    } catch (error) {
      failed++;
      console.error(`FAIL ${name}: ${title}\n${error.stack.slice(0, 1500)}`);
    }
  }
  process.exitCode = failed ? 1 : 0;
}
