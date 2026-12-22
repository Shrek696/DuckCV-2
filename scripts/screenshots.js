// Takes the README pictures from the finished site in dist/.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { serve } from "./serve.js";

const { url, close } = await serve("dist");
const browser = await chromium.launch();
mkdirSync("docs/screenshots", { recursive: true });

async function shoot(name, viewport, steps) {
  const page = await browser.newPage({ viewport });
  await page.goto(url);
  await page.waitForSelector("html[data-ready]");
  await steps(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `docs/screenshots/${name}.png` });
  await page.close();
}
const shown = (page) => page.waitForSelector(".pages img");

await shoot("start", { width: 1440, height: 900 }, async () => {});
await shoot("editor", { width: 1440, height: 900 }, async (page) => {
  await page.locator(".sheet", { hasText: "Sidebar" }).click();
  await shown(page);
});
await shoot("fonts", { width: 1440, height: 900 }, async (page) => {
  await page.locator(".sheet", { hasText: "Atelier" }).click();
  await shown(page);
  await page.click("#design-headingFont");
});
await shoot("phone", { width: 390, height: 844 }, async (page) => {
  await page.locator(".sheet", { hasText: "Timeline" }).click();
  await page.locator(".pane-switch").getByRole("button", { name: "Preview" }).click();
  await shown(page);
});
await browser.close();
close();
