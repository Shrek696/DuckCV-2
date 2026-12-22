// The design agent with the real model. Needs WebGPU and downloads about 600 MB from Hugging Face,
// so it is not part of `npm test`. Run: node tests/browser/real-model.js
import { chromium } from "playwright";
import { serve } from "../../scripts/serve.js";
import { assert, download, pickTemplate, ready, settled } from "./helpers.js";

const server = await serve(process.env.SITE_ROOT || ".");
const browser = await chromium.launch({ channel: "chromium", args: ["--enable-unsafe-webgpu"] });
const page = await (
  await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
).newPage();
const external = [];
const problems = [];
page.context().on("request", (request) => {
  const url = new URL(request.url());
  if (url.protocol.startsWith("http") && url.hostname !== "127.0.0.1")
    external.push({ method: request.method(), host: url.hostname, body: request.postData(), url: url.href });
});
page.on("console", (m) => /content security policy/i.test(m.text()) && problems.push(m.text()));
page.on("pageerror", (e) => problems.push(e.message));

await page.goto(server.url);
await ready(page);
await pickTemplate(page, "Stockholm");
const saved = async () => JSON.parse((await download(page, () => page.click("#save"))).bytes);
const before = await saved();
await page.click("#tab-agent");
assert.equal(external.length, 0);

// A real download, stopped half way.
await page.getByRole("button", { name: "Download model" }).click();
await page.waitForFunction(() => document.querySelector("progress")?.value > 30, null, { timeout: 60_000 });
await page.getByRole("button", { name: "Cancel" }).click();
await page.getByRole("button", { name: "Download model" }).waitFor();
await page.waitForTimeout(300);
const afterCancel = external.length;
await page.waitForTimeout(1500);
assert.equal(external.length, afterCancel, "requests continued after Cancel");
assert.deepEqual(await page.evaluate(() => caches.keys()), []);
console.log("PASS real model: cancel stops the download");

await page.getByRole("button", { name: "Download model" }).click();
await page.getByRole("button", { name: "Make 3 designs" }).waitFor({ timeout: 240_000 });
const downloads = external.length;
for (const wish of ["Luftig och klassisk, mörkgrön", "Bold and modern, dark red"]) {
  const started = Date.now();
  await page.fill("#wish", wish);
  await page.getByRole("button", { name: "Make 3 designs" }).click();
  await page.locator(".idea").nth(2).waitFor({ timeout: 90_000 });
  console.log(
    `"${wish}" in ${((Date.now() - started) / 1000).toFixed(1)} s:`,
    (await page.locator(".idea > div").allInnerTexts())
      .map((t) => t.replaceAll("\n", ", ").replace(/,?\s*Use this design/, ""))
      .join(" | "),
  );
}
await page.screenshot({ path: "output/agent-real.png" });
assert.deepEqual(await saved(), before);
await page.locator(".idea").first().getByRole("button", { name: "Use this design" }).click();
await settled(page);
assert.deepEqual((await saved()).content, before.content);
await page.click("#undo");
assert.deepEqual(await saved(), before);
assert.equal(external.length, downloads, "writing a wish must not cause requests");
console.log("PASS real model: three designs, apply and undo");

for (const { method, host, body } of external) {
  assert.ok(["GET", "HEAD"].includes(method) && !body, method);
  assert.ok(host === "huggingface.co" || host.endsWith(".hf.co"), host);
}
await page.getByRole("button", { name: "Delete everything" }).click();
await page.locator("dialog").getByRole("button", { name: "Delete everything" }).click();
await page.getByRole("heading", { name: "Choose a template" }).waitFor();
assert.deepEqual(await page.evaluate(() => caches.keys()), []);
assert.deepEqual(problems, []);
console.log("PASS real model: only GET requests to Hugging Face, and Delete everything removes the model");
await browser.close();
server.close();
