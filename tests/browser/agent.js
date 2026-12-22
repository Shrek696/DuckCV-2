// The design agent without a graphics card: missing WebGPU, and a stand-in for the model.
// The real model is tested by tests/browser/real-model.js, which needs WebGPU and a large download.
import { assert, download, openApp, openSection, pickTemplate, ready, run, settled } from "./helpers.js";

const FAKE_GPU = `Object.defineProperty(navigator, "gpu", { value: { requestAdapter: async () => ({ features: new Set(["shader-f16"]) }) } });`;

// Stands in for web/agent/worker.js. The first answers are bad on purpose.
const FAKE_WORKER = `
const answers = [
  "<script>alert(1)</script>",
  '{"templateId":"banner","content":{"contact":{"fullName":"Changed"}}}',
  '{"templateId":"banner","color":"green","fonts":"modern Inter","spacing":"normal","textSize":"normal"}',
  '{"templateId":"sidebar","color":"navy","fonts":"friendly Rubik","spacing":"normal","textSize":"normal"}',
  '{"templateId":"minimal","color":"dark red","fonts":"modern Outfit","spacing":"airy","textSize":"large"}',
];
let turn = 0;
self.onmessage = async ({ data }) => {
  if (data.name === "load") {
    for (let i = 1; i <= 20; i++) { postMessage({ progress: i * 1e7 }); await new Promise((r) => setTimeout(r, 100)); }
    return postMessage({ id: data.id, value: null });
  }
  self.seen = JSON.stringify(data.args);
  if (/Elin|elin@|Ängsmark/.test(self.seen)) return postMessage({ id: data.id, error: "the CV was sent to the model" });
  postMessage({ id: data.id, value: answers[turn++ % answers.length] });
};`;

async function openWithFakeModel() {
  const app = await openApp();
  await app.context.addInitScript(FAKE_GPU);
  await app.context.route("**/web/agent/worker.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: FAKE_WORKER }),
  );
  await app.page.reload();
  await ready(app.page);
  return app;
}
const saved = async (page) => JSON.parse((await download(page, () => page.click("#save"))).bytes);

await run("agent", {
  async "without WebGPU there is a clear message and the editor works"() {
    const app = await openApp();
    await app.context.addInitScript(`Object.defineProperty(navigator, "gpu", { value: undefined });`);
    await app.page.reload();
    await ready(app.page);
    const { page } = app;
    await pickTemplate(page, "Stockholm");
    await page.click("#tab-agent");
    await page.getByText("The agent does not work in this browser.").waitFor();
    assert.equal(await page.getByRole("button", { name: "Download model" }).count(), 0);
    await openSection(page, "Contact");
    await page.fill("#field-contact-fullName", "Works Anyway");
    await settled(page);
    assert.ok((await download(page, () => page.click("#download"))).bytes.length > 10_000);
    assert.deepEqual(app.external, []);
    await app.close();
  },

  async "nothing is downloaded before the click, and Cancel stops it"() {
    const app = await openWithFakeModel();
    const { page } = app;
    await pickTemplate(page, "Stockholm");
    await page.click("#tab-agent");
    const offer = page.locator("#agent");
    for (const text of ["MB", "huggingface.co/", "Apache-2.0"])
      assert.ok((await offer.innerText()).includes(text), text);
    await page.waitForTimeout(500);
    assert.deepEqual(app.external, []);
    await page.getByRole("button", { name: "Download model" }).click();
    await page.locator("progress").waitFor();
    await page.waitForFunction(() => document.querySelector("progress").value > 0);
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Download model" }).waitFor();
    assert.deepEqual(await page.evaluate(() => caches.keys()), []);
    await app.close();
  },

  async "bad answers are refused, three designs are shown, and undo works"() {
    const app = await openWithFakeModel();
    const { page } = app;
    await pickTemplate(page, "Stockholm");
    const before = await saved(page);
    await page.click("#tab-agent");
    await page.getByRole("button", { name: "Download model" }).click();
    await page.fill("#wish", "Luftig och varm");
    await page.getByRole("button", { name: "Make 3 designs" }).click();
    await page.locator(".idea").nth(2).waitFor();
    assert.equal(await page.locator(".idea").count(), 3);
    assert.deepEqual(await saved(page), before, "showing designs must not change the CV");
    assert.match(await page.locator(".idea").nth(2).innerText(), /from 1 to 2 pages/);
    await page.locator(".idea").nth(1).getByRole("button", { name: "Use this design" }).click();
    await settled(page);
    const after = await saved(page);
    assert.equal(after.design.templateId, "sidebar");
    assert.deepEqual(after.content, before.content);
    await page.click("#undo");
    assert.deepEqual(await saved(page), before);
    await page.getByRole("button", { name: "Discard all" }).click();
    assert.equal(await page.locator(".idea").count(), 0);
    assert.deepEqual(app.external, []);
    assert.deepEqual(app.problems, []);
    await app.close();
  },
});
