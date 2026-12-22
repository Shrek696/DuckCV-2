// What the design agent accepts from the model. Runs in Node, no browser needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { answerPieces, applyPatch, buildMessages, choices, parsePatch } from "../web/agent/schema.js";
import { exampleContent } from "../web/data/example.js";
import { TEMPLATES, startingDesign, switchTemplate } from "../web/data/templates.js";
import { contrast, designWarnings, readableOnWhite, tidyUrl } from "../web/state/checks.js";

const good = { templateId: "banner", color: "dark green", fonts: "modern Inter", spacing: "airy", textSize: "normal" };
const parse = (answer) => parsePatch(answer, choices());

test("accepts a plain design change", () => {
  assert.deepEqual(parse(JSON.stringify(good)).patch, good);
});

test("refuses everything else", () => {
  const bad = [
    "",
    "Sure! Here is your design",
    "null",
    "[]",
    "{}",
    '"banner"',
    `${JSON.stringify(good)} <script>alert(1)</script>`,
    JSON.stringify({ ...good, content: { contact: { fullName: "x" } } }),
    JSON.stringify({ ...good, accentColor: "#FFFFFF" }),
    JSON.stringify({ ...good, paper: "a4" }),
    '{"templateId":"banner","__proto__":{"x":1}}',
    '{"templateId":"banner","constructor":1}',
    JSON.stringify({ templateId: "<img src=x onerror=alert(1)>" }),
    JSON.stringify({ templateId: ["banner"] }),
    JSON.stringify({ fonts: "Comic Sans MS" }),
    JSON.stringify({ color: "#14532D" }),
    JSON.stringify({ color: 'green"; #import "x"' }),
    JSON.stringify({ textSize: 4 }),
    JSON.stringify({ spacing: "toString" }),
  ];
  for (const answer of bad) assert.ok(parse(answer).error, answer);
  assert.ok(parsePatch(JSON.stringify(good), choices(["banner"])).error, "a template that was already suggested");
});

test("every possible answer is valid, readable and uses included fonts", () => {
  const { families } = JSON.parse(readFileSync("assets/fonts/manifest.json", "utf8"));
  const included = new Set(families.map((f) => f.family));
  const allowed = choices();
  for (const [key, values] of Object.entries(allowed)) {
    for (const value of values) {
      const { patch } = parse(JSON.stringify({ ...good, [key]: value }));
      const { design } = applyPatch(startingDesign(), patch);
      assert.deepEqual(designWarnings(design), [], value);
      assert.ok(included.has(design.headingFont) && included.has(design.bodyFont), value);
    }
  }
  const pieces = answerPieces(allowed);
  assert.deepEqual(parse(pieces.map((texts) => texts[0]).join("")).patch.templateId, allowed.templateId[0]);
  assert.deepEqual(parse(pieces.map((texts) => texts.at(-1)).join("")).patch.templateId, allowed.templateId.at(-1));
});

test("corrects designs that would be hard to read", () => {
  const { design, notes } = applyPatch({ ...startingDesign(), textColor: "#FFFF66" }, { textSize: "normal" });
  assert.ok(contrast(design.textColor, "#FFFFFF") >= 4.5);
  assert.equal(notes.length, 1);
  const side = applyPatch({ ...startingDesign("sidebar"), sidebarColor: "#888888" }, { color: "red" }).design;
  assert.deepEqual(designWarnings(side), []);
  assert.equal(readableOnWhite("#000000"), "#000000");
});

test("the model is never shown the CV", () => {
  const sent = JSON.stringify(buildMessages({ wish: "calm" }));
  const { contact, sections } = exampleContent();
  for (const secret of [contact.fullName, contact.email, contact.phone, sections[2].items[0].subtitle])
    assert.ok(!sent.includes(secret));
});

test("changing template keeps what the user changed by hand", () => {
  const mine = { ...startingDesign("stockholm", "us-letter"), accentColor: "#123456" };
  const next = switchTemplate(mine, "atelier");
  assert.equal(next.accentColor, "#123456");
  assert.equal(next.bodyFont, "EB Garamond");
  assert.equal(next.paper, "us-letter");
});

test("every template starts readable", () => {
  for (const { id } of TEMPLATES) assert.deepEqual(designWarnings(startingDesign(id)), [], id);
});

test("web addresses are completed but never invented", () => {
  assert.equal(tidyUrl(" example.com/me "), "https://example.com/me");
  assert.equal(tidyUrl("http://example.com"), "http://example.com");
  assert.equal(tidyUrl("javascript:alert(1)"), "javascript:alert(1)");
  assert.equal(tidyUrl("my page"), "my page");
});
