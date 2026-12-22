// Fonts: included, uploaded, and downloaded after a click.
import { readFileSync } from "node:fs";
import { assert, chooseFile, download, openApp, pickTemplate, readPdf, ready, run, settled } from "./helpers.js";

await run("fonts", {
  async "every included font works for text and headings"() {
    const app = await openApp();
    const { page } = app;
    await pickTemplate(page, "Stockholm");
    const { families } = JSON.parse(readFileSync("assets/fonts/manifest.json", "utf8"));
    assert.equal(families.length, 30);
    for (const { family } of families) {
      await page.locator("#design-bodyFont").click();
      await page.fill("#font-search", family);
      await page.locator(".font-choice", { has: page.getByAltText(family, { exact: true }) }).click();
      await settled(page);
      const { bytes } = await download(page, () => page.click("#download"));
      const pdf = await readPdf(bytes);
      assert.ok(pdf.text.includes("Björk & Åhl Landskap"), family);
      const names = [...bytes.toString("latin1").matchAll(/\/FontName ?\/[A-Z]{6}\+([\w-]+)/g)].map((m) => m[1]);
      const plain = family.replaceAll(" ", "").toLowerCase();
      assert.ok(
        names.some((n) => n.toLowerCase().replaceAll("-", "").startsWith(plain)),
        `${family} is not in the PDF: ${names}`,
      );
    }
    assert.deepEqual(app.external, []);
    assert.deepEqual(app.problems, []);
    await app.close();
  },

  async "upload is kept on the device, broken files are refused"() {
    const app = await openApp();
    const { page } = app;
    await pickTemplate(page, "Stockholm");
    const font = readFileSync("assets/fonts/zilla-slab/bold.ttf");
    const upload = (name, buffer) => async () => {
      await page.locator("#design-headingFont").click();
      await chooseFile(page, () => page.getByRole("button", { name: "Upload TTF or OTF" }).click(), {
        name,
        mimeType: "font/ttf",
        buffer,
      });
    };
    for (const [name, buffer] of [
      ["text.ttf", Buffer.from("hello, not a font at all")],
      ["cut.ttf", font.subarray(0, 4000)],
      ["empty.ttf", Buffer.alloc(0)],
    ]) {
      await upload(name, buffer)();
      await page.locator(".toast.warn", { hasText: name }).waitFor();
      assert.equal(await page.locator("#design-headingFont").innerText(), "Inter");
    }
    await upload("mine.ttf", font)();
    await settled(page);
    assert.match(await page.locator("#design-headingFont").innerText(), /Zilla Slab/);
    await page.waitForTimeout(500);
    await page.reload();
    await ready(page);
    await settled(page);
    await page.locator("#design-headingFont").click();
    await page.locator(".font-list", { hasText: "On this device" }).waitFor();
    assert.deepEqual(app.external, []);
    assert.deepEqual(app.problems, []);
    await app.close();
  },

  async "Fontsource is contacted only after Download is pressed"() {
    const app = await openApp();
    const { page } = app;
    await pickTemplate(page, "Stockholm");
    await page.locator("#design-bodyFont").click();
    await page.fill("#font-search", "ABeeZee");
    await page.locator(".font-list", { hasText: "cdn.jsdelivr.net" }).waitFor();
    await page.waitForTimeout(500);
    assert.deepEqual(app.external, []);
    await page.getByRole("button", { name: "Download ABeeZee" }).click();
    await page.locator("#design-bodyFont", { hasText: "ABeeZee" }).waitFor();
    await page.fill("#field-contact-fullName", "Łucja Åberg");
    await settled(page);
    assert.ok(app.external.length > 0);
    for (const request of app.external)
      assert.match(
        request,
        /^GET https:\/\/cdn\.jsdelivr\.net\/fontsource\/fonts\/abeezee@\d+\.\d+\.\d+\/latin(-ext)?-\d+-(normal|italic)\.ttf$/,
      );
    const used = app.external.length;
    await page.waitForTimeout(500);
    await page.reload();
    await ready(page);
    await settled(page);
    const { bytes } = await download(page, () => page.click("#download"));
    assert.ok(/\+ABeeZee/.test(bytes.toString("latin1")));
    assert.equal(app.external.length, used, "the saved font was downloaded again");
    assert.deepEqual(app.problems, []);
    await app.close();
  },
});
