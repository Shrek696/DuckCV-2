// The full flow: choose, write, design, save, reload, delete.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  assert,
  chooseFile,
  download,
  openApp,
  openSection,
  pickTemplate,
  readPdf,
  ready,
  run,
  settled,
} from "./helpers.js";

const jsonFile = (name, data) => ({
  name,
  mimeType: "application/json",
  buffer: Buffer.from(typeof data === "string" ? data : JSON.stringify(data)),
});
const savedCv = async (page) => JSON.parse((await download(page, () => page.click("#save"))).bytes);

await run("editor", {
  async "write a CV, download the PDF, no outside requests"() {
    const app = await openApp();
    const { page } = app;
    await pickTemplate(page, "Stockholm", { empty: true });
    await page.fill("#field-contact-fullName", "Åsa Örnström-Ek");
    await page.fill("#field-contact-headline", "Språklärare");
    await page.fill("#field-contact-email", "asa@example.com");
    const jobs = await openSection(page, "Experience");
    await jobs.getByRole("button", { name: "Add job" }).click();
    await page.keyboard.type("Lärare i café-svenska");
    await jobs.getByLabel("Employer").fill("Blå Skolan");
    await jobs.getByLabel("Bullet points").fill("Första punkten\nAndra punkten");
    await settled(page);
    const { name, bytes } = await download(page, () => page.click("#download"));
    assert.equal(name, "Åsa-Örnström-Ek-CV.pdf");
    const pdf = await readPdf(bytes);
    assert.equal(pdf.pages.length, 1);
    const order = [
      "Åsa Örnström-Ek",
      "Språklärare",
      "asa@example.com",
      "Lärare i café-svenska",
      "Blå Skolan",
      "Första punkten",
      "Andra punkten",
    ];
    let at = -1;
    for (const text of order) {
      const found = pdf.text.indexOf(text);
      assert.ok(found > at, `"${text}" is missing or in the wrong place:\n${pdf.text}`);
      at = found;
    }
    assert.ok(pdf.tagged && pdf.embeddedFonts > 0);
    assert.ok(!/duck/i.test(bytes.toString("latin1")), "the PDF mentions DuckCV");
    assert.ok(!/Skills|Projects/.test(pdf.text), "empty sections must not print a heading");
    assert.deepEqual(app.external, []);
    assert.deepEqual(app.problems, []);
    await app.close();
  },

  async "all 12 templates give different, readable PDFs on both paper sizes"() {
    const app = await openApp();
    const { page } = app;
    await pickTemplate(page, "Stockholm");
    const before = (await savedCv(page)).content;
    mkdirSync("output/pdf", { recursive: true });
    const seen = new Set();
    for (const paper of ["A4", "US Letter"]) {
      await page.getByLabel(paper, { exact: true }).check();
      for (const card of await page.locator(".template").all()) {
        const name = await card.innerText();
        await card.click();
        await settled(page);
        assert.equal(await page.locator(".pages img").count(), 1, `${name} does not fit the example on one page`);
        const { bytes } = await download(page, () => page.click("#download"));
        writeFileSync(`output/pdf/${name}-${paper.replace(" ", "")}.pdf`, bytes);
        const pdf = await readPdf(bytes);
        assert.deepEqual(pdf.sizes[0], paper === "A4" ? [595, 842] : [612, 792]);
        for (const text of [
          "Elin Sandström",
          "Ängsmark Studio",
          "Göteborg",
          "Conversational",
          "example.com/elin",
          "Tender",
        ]) {
          assert.ok(pdf.text.replace(/\s+/g, " ").includes(text), `${name} lost "${text}"`);
        }
        assert.ok(pdf.tagged && pdf.embeddedFonts > 0, name);
        seen.add(bytes.length);
      }
    }
    assert.equal(seen.size, 24, "two templates gave the same PDF");
    assert.deepEqual((await savedCv(page)).content, before, "design changes touched the text");
    assert.deepEqual(app.external, []);
    assert.deepEqual(app.problems, []);
    await app.close();
  },

  async "sections can be added, renamed, hidden, moved, deleted and undone"() {
    const app = await openApp();
    const { page } = app;
    await pickTemplate(page, "Gridline");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Körkort");
    await page.waitForTimeout(100);
    let cv = await savedCv(page);
    assert.equal(cv.content.sections.at(-1).title, "Körkort");
    await page.locator('[aria-label="Move Körkort up"], [aria-label="Move New section up"]').click();
    cv = await savedCv(page);
    assert.equal(cv.content.sections.at(-2).title, "Körkort");
    await page.getByRole("button", { name: "Hide Skills" }).click();
    await settled(page);
    let pdf = await readPdf((await download(page, () => page.click("#download"))).bytes);
    assert.ok(!pdf.text.includes("SKILLS") && !pdf.text.includes("Perennials, rain"));
    await page.click("#undo");
    const skills = await openSection(page, "Skills");
    await skills.getByRole("button", { name: "Delete section" }).click();
    assert.ok(!(await savedCv(page)).content.sections.some((s) => s.kind === "skills"));
    await page.click("#undo");
    assert.equal((await savedCv(page)).content.sections.find((s) => s.kind === "skills").items.length, 4);
    await page.click("#redo");
    assert.ok(!(await savedCv(page)).content.sections.some((s) => s.kind === "skills"));
    assert.deepEqual(app.problems, []);
    await app.close();
  },

  async "a new page gives a warning, and a long CV reaches 3 pages in every template"() {
    const app = await openApp();
    const { page } = app;
    await pickTemplate(page, "Compact");
    assert.equal(await page.locator(".page-notice p").count(), 0);
    const cv = await savedCv(page);
    const job = cv.content.sections.find((s) => s.kind === "experience").items[0];
    cv.content.sections.find((s) => s.kind === "experience").items = Array.from({ length: 34 }, (_, i) => ({
      ...job,
      id: `j${i}`,
      title: `Uppdrag ${i + 1}`,
    }));
    cv.content.contact.fullName = "Maximiliana Alexandrina Wolfeschlegelsteinhausenbergerdorff-Österbergsson";
    await chooseFile(page, () => page.click("#open"), jsonFile("long.duckcv.json", cv));
    await settled(page);
    await page.locator(".page-notice").getByText("has started").waitFor();
    for (const card of await page.locator(".template").all()) {
      await card.click();
      await settled(page);
      const pdf = await readPdf((await download(page, () => page.click("#download"))).bytes);
      assert.ok(pdf.pages.length >= 3, `${await card.innerText()}: ${pdf.pages.length} pages`);
      assert.equal(await page.locator(".pages img").count(), pdf.pages.length, "preview and PDF differ");
      for (let i = 1; i <= 34; i++) assert.ok(pdf.text.includes(`Uppdrag ${i}`), `Uppdrag ${i} is missing`);
    }
    assert.deepEqual(app.problems, []);
    await app.close();
  },

  async "broken and hostile files change nothing"() {
    const app = await openApp();
    const { page } = app;
    await pickTemplate(page, "Banner");
    const before = await savedCv(page);
    const bad = [
      jsonFile("cut.duckcv.json", '{"version":1,"content":{"contact"'),
      jsonFile("array.duckcv.json", "[]"),
      jsonFile("other.duckcv.json", { hello: 1 }),
      jsonFile("future.duckcv.json", { version: 99, content: {}, design: {} }),
      jsonFile("null.duckcv.json", { version: 1, content: null, design: null }),
      jsonFile("huge.duckcv.json", " ".repeat(9 * 1024 * 1024)),
      { name: "photo.json", mimeType: "application/json", buffer: readFileSync("assets/duck.png") },
    ];
    for (const file of bad) {
      await chooseFile(page, () => page.click("#open"), file);
      await page.locator(".toast.warn", { hasText: file.name }).waitFor();
      assert.deepEqual(await savedCv(page), before, file.name);
    }
    const hostile = structuredClone(before);
    hostile.content.contact.fullName = "<img src=x onerror=alert(1)> #panic() $x$";
    hostile.content.sections[1].title = "</svg><script>window.hacked=1</script>";
    hostile.content.sections.push({
      id: "x",
      kind: "links",
      title: "L",
      visible: true,
      items: [{ title: "bad", url: "javascript:alert(1)" }],
    });
    hostile.design.accentColor = "red;background:url(https://evil.example)";
    hostile.design.fontSizePt = -5;
    hostile.design.extra = { deep: true };
    await chooseFile(page, () => page.click("#open"), jsonFile("hostile.duckcv.json", hostile));
    await page.locator(".toast.warn", { hasText: "not allowed" }).waitFor();
    await settled(page);
    const now = await savedCv(page);
    assert.equal(now.design.fontSizePt, 8.5);
    assert.match(now.design.accentColor, /^#[0-9A-F]{6}$/);
    assert.equal(now.design.extra, undefined);
    assert.ok(!JSON.stringify(now).includes("javascript:"));
    assert.equal(await page.evaluate(() => window.hacked), undefined);
    const pdf = await readPdf((await download(page, () => page.click("#download"))).bytes);
    assert.ok(pdf.text.includes("#panic()"));
    assert.deepEqual(app.external, []);
    assert.deepEqual(app.problems, []);
    await app.close();
  },

  async "photo: off by default, kept local, bad files refused"() {
    const app = await openApp();
    const { page } = app;
    await pickTemplate(page, "Split");
    assert.equal(await page.getByLabel("Show a photo").isChecked(), false);
    await page.getByLabel("Show a photo").check();
    await chooseFile(page, () => page.getByRole("button", { name: "Choose photo" }).click(), {
      name: "bad.png",
      mimeType: "image/png",
      buffer: Buffer.from("not a picture"),
    });
    await page.locator(".toast.warn").waitFor();
    await chooseFile(page, () => page.getByRole("button", { name: "Choose photo" }).click(), "assets/duck.png");
    await page.getByAltText("Your photo").waitFor();
    await settled(page);
    assert.match((await savedCv(page)).content.contact.photoDataUrl, /^data:image\/png;base64,/);
    await page.getByLabel("Show a photo").uncheck();
    await settled(page);
    assert.deepEqual(app.external, []);
    assert.deepEqual(app.problems, []);
    await app.close();
  },

  async "reload keeps the CV, and Delete everything removes it"() {
    const app = await openApp();
    const { page } = app;
    await pickTemplate(page, "Minimal", { empty: true });
    await page.fill("#field-contact-fullName", "Reload Räksmörgås");
    await page.waitForTimeout(700);
    await page.reload();
    await ready(page);
    assert.equal(await page.inputValue("#field-contact-fullName"), "Reload Räksmörgås");
    await page.locator("#design-bodyFont").click();
    await chooseFile(
      page,
      () => page.getByRole("button", { name: "Upload TTF or OTF" }).click(),
      "assets/fonts/karla/upright.ttf",
    );
    await settled(page);
    await page.evaluate(() => caches.open("duckcv-2-model").then((cache) => cache.put("./x", new Response("x"))));
    await page.evaluate(() => localStorage.setItem("another-site-on-this-address", "keep"));
    await page.getByRole("button", { name: "Delete everything" }).click();
    await page.locator("dialog").getByRole("button", { name: "Delete everything" }).click();
    await page.getByRole("heading", { name: "Choose a template" }).waitFor();
    const left = await page.evaluate(async () => ({
      databases: (await indexedDB.databases()).map((d) => d.name),
      caches: await caches.keys(),
      other: localStorage.getItem("another-site-on-this-address"),
      session: sessionStorage.length,
    }));
    assert.deepEqual(left, { databases: [], caches: [], other: "keep", session: 0 });
    await page.reload();
    await ready(page);
    assert.equal(await page.getByRole("button", { name: "Continue your CV" }).count(), 0);
    await pickTemplate(page, "Atelier"); // The app still works after deleting.
    assert.deepEqual(app.external, []);
    assert.deepEqual(app.problems, []);
    await app.close();
  },

  async "workers cannot reach other sites"() {
    const app = await openApp();
    const { page, context } = app;
    await context.route("https://example.com/**", (route) => route.fulfill({ body: "reached" }));
    const answer = await page
      .evaluate(async () => {
        const { moduleWorker } = await import("/web/engine/module-worker.js");
        const worker = moduleWorker("./tests-only-worker.js");
        return new Promise((resolve) => {
          worker.onmessage = ({ data }) => resolve(data);
          worker.onerror = () => resolve("worker did not start");
        });
      })
      .catch((error) => error.message);
    assert.equal(answer, "worker did not start", "a missing file must fail cleanly");
    await context.route("**/tests-only-worker.js", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: 'fetch("https://example.com/leak").then(() => postMessage("leaked"), () => postMessage("blocked"));',
      }),
    );
    const leak = await page.evaluate(async () => {
      const { moduleWorker } = await import("/web/engine/module-worker.js");
      const worker = moduleWorker("./tests-only-worker.js");
      return new Promise((resolve) => (worker.onmessage = ({ data }) => resolve(data)));
    });
    assert.equal(leak, "blocked");
    await app.close();
  },
});
