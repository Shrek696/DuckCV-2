// Keyboard use, names for every control, and contrast.
import { contrast } from "../../web/state/checks.js";
import { assert, openApp, pickTemplate, run, settled } from "./helpers.js";

// Reads the real colors of every visible text on the page.
const textColors = (page) =>
  page.evaluate(() => {
    const parse = (color) => {
      const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
      return { r, g, b, a };
    };
    const hex = ({ r, g, b }) => `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
    const background = (node) => {
      for (let n = node; n; n = n.parentElement) {
        const color = parse(getComputedStyle(n).backgroundColor);
        if (color.a > 0.99) return color;
      }
      return { r: 0, g: 0, b: 0 };
    };
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent.trim();
      const node = walker.currentNode.parentElement;
      if (
        !text ||
        !node.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true }) ||
        node.closest(":disabled, .sr-only, .skip, noscript, option")
      )
        continue;
      const style = getComputedStyle(node);
      out.push({ text: text.slice(0, 40), fg: hex(parse(style.color)), bg: hex(background(node)) });
    }
    return out;
  });

const unnamed = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("button, a[href], input, select, textarea")]
      .filter(
        (n) =>
          n.checkVisibility() &&
          !(
            n.getAttribute("aria-label") ||
            n.getAttribute("aria-labelledby") ||
            n.labels?.length ||
            n.textContent.trim() ||
            n.querySelector("img[alt]:not([alt=''])")
          ),
      )
      .map((n) => n.outerHTML.slice(0, 120)),
  );

async function check(page, where) {
  assert.deepEqual(await unnamed(page), [], `${where}: controls without a name`);
  const weak = (await textColors(page)).filter(({ fg, bg }) => contrast(fg, bg) < 4.5);
  assert.deepEqual(weak, [], `${where}: weak contrast`);
}

await run("accessibility", {
  async "names and contrast on every screen"() {
    const app = await openApp();
    const { page } = app;
    await check(page, "start");
    await page.getByRole("button", { name: "Privacy" }).click();
    await check(page, "privacy");
    await page.keyboard.press("Escape");
    await pickTemplate(page, "Timeline");
    while (await page.locator('.section-toggle[aria-expanded="false"]').count())
      await page.locator('.section-toggle[aria-expanded="false"]').first().click();
    await check(page, "editor");
    await page.locator("#design-bodyFont").click();
    await page.fill("#font-search", "sans");
    await check(page, "fonts");
    await page.locator("dialog").getByRole("button", { name: "Close" }).click();
    await page.click("#tab-agent");
    await check(page, "agent");
    await app.close();
  },

  async "the whole flow works with the keyboard only"() {
    const app = await openApp();
    const { page } = app;
    const tabTo = async (test) => {
      for (let i = 0; i < 160; i++) {
        await page.keyboard.press("Tab");
        const ring = await page.evaluate(() => {
          const node = document.activeElement;
          const shown = node.matches(".choice-row input") ? node.nextElementSibling : node;
          const style = getComputedStyle(shown);
          return {
            ok: node === document.body || (style.outlineStyle !== "none" && style.outlineColor === "rgb(23, 237, 253)"),
            html: node.outerHTML.slice(0, 90),
          };
        });
        assert.ok(ring.ok, `no focus ring on ${ring.html}`);
        if (await page.evaluate(test)) return;
      }
      assert.fail(`could not reach ${test}`);
    };
    await tabTo(() => document.activeElement.classList.contains("sheet"));
    await page.keyboard.press("Enter");
    await settled(page);
    await page.keyboard.press("Tab");
    await tabTo(() => document.activeElement.id === "field-contact-fullName");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Kim Tangent");
    await page.waitForTimeout(100);
    await page.keyboard.press("ControlOrMeta+z");
    assert.equal(await page.inputValue("#field-contact-fullName"), "Elin Sandström");
    assert.equal(
      await page.evaluate(() => document.activeElement.id),
      "field-contact-fullName",
      "undo must keep the focus",
    );
    await page.keyboard.press("ControlOrMeta+y");
    assert.equal(await page.inputValue("#field-contact-fullName"), "Kim Tangent");
    await tabTo(() => document.activeElement.classList.contains("stage"));
    await tabTo(() => document.activeElement.id === "tab-design");
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.getAttribute("#tab-agent", "aria-selected"), "true");
    await page.keyboard.press("ArrowLeft");
    await tabTo(() => document.activeElement.classList.contains("template"));
    await page.keyboard.press("Enter");
    await settled(page);
    assert.ok(
      await page.evaluate(() => document.activeElement.classList.contains("template")),
      "choosing a template must keep the focus",
    );
    await app.close();
  },

  async "small screens show one panel at a time without sideways scrolling"() {
    const app = await openApp({ viewport: { width: 390, height: 844 } });
    const { page } = app;
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok((await overflow()) <= 0, "start page scrolls sideways");
    await page.locator(".sheet").first().click();
    for (const pane of ["Preview", "Design", "Content"]) {
      await page.locator(".pane-switch").getByRole("button", { name: pane }).click();
      if (pane === "Preview") await settled(page);
      assert.ok((await overflow()) <= 0, `${pane} scrolls sideways`);
    }
    await app.close();
  },
});
