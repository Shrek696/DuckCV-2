// What the model is asked, which answers it can give, and the strict check of what comes back.
// The model sees the wish and the list of choices. It never sees the CV.
import { TEMPLATES, switchTemplate, templateById } from "../data/templates.js";
import { MIN_TEXT_PT, designWarnings, readableOnWhite } from "../state/checks.js";

// Small models pick a color by name far better than they write a hex code.
export const PALETTE = {
  black: "#16181D",
  gray: "#4B5563",
  navy: "#12355B",
  blue: "#1D4ED8",
  teal: "#0F766E",
  green: "#15803D",
  "dark green": "#14532D",
  olive: "#4D5A12",
  brown: "#6B3F1D",
  orange: "#B4480A",
  red: "#B91C1C",
  "dark red": "#7F1D1D",
  pink: "#BE185D",
  purple: "#6B21A8",
};
// Pairs that work together. All of them are included fonts.
export const FONT_PAIRS = {
  "modern Inter": ["Inter", "Inter"],
  "modern Archivo": ["Archivo", "Inter"],
  "modern Space Grotesk": ["Space Grotesk", "Public Sans"],
  "modern Outfit": ["Outfit", "Albert Sans"],
  "friendly Nunito Sans": ["Nunito Sans", "Nunito Sans"],
  "friendly Rubik": ["Rubik", "Rubik"],
  "narrow Barlow": ["Barlow", "Barlow"],
  "classic serif EB Garamond": ["EB Garamond", "EB Garamond"],
  "classic serif Libre Baskerville": ["Libre Baskerville", "Source Serif 4"],
  "elegant serif Cormorant Garamond": ["Cormorant Garamond", "Lora"],
  "sturdy serif Zilla Slab": ["Zilla Slab", "IBM Plex Sans"],
  "technical JetBrains Mono": ["JetBrains Mono", "IBM Plex Sans"],
};
const SPACING = {
  tight: { marginMm: 12, sectionGapPt: 8, itemGapPt: 4 },
  normal: {},
  airy: { marginMm: 22, sectionGapPt: 20, itemGapPt: 11 },
};
const TEXT_SIZE = { small: { fontSizePt: 9 }, normal: {}, large: { fontSizePt: 11.5 } };

// The only keys and values that exist. `avoid` removes templates that were already suggested.
export function choices(avoid = []) {
  return {
    templateId: TEMPLATES.map((t) => t.id).filter((id) => !avoid.includes(id)),
    color: Object.keys(PALETTE),
    fonts: Object.keys(FONT_PAIRS),
    spacing: Object.keys(SPACING),
    textSize: Object.keys(TEXT_SIZE),
  };
}

// The answer as a chain of pieces: fixed text, or one of several texts. The worker lets the
// model choose only between these, so it cannot write anything else.
export function answerPieces(allowed) {
  const keys = Object.keys(allowed);
  return [
    ["{"],
    ...keys.flatMap((key, i) => [
      [`${i ? " " : ""}"${key}": "`],
      allowed[key].map((value) => `${value}"${i < keys.length - 1 ? "," : "}"}`),
    ]),
  ];
}

const EXAMPLES = [
  [
    "Få plats med mer, mörkblå",
    { templateId: "compact", color: "navy", fonts: "narrow Barlow", spacing: "tight", textSize: "small" },
  ],
  [
    "Bold, modern, blue",
    { templateId: "headline", color: "blue", fonts: "modern Archivo", spacing: "normal", textSize: "normal" },
  ],
  [
    "Varm och klassisk med luft, brun",
    { templateId: "atelier", color: "brown", fonts: "classic serif EB Garamond", spacing: "airy", textSize: "normal" },
  ],
];
const SWEDISH =
  "lugn = calm, luftig = airy, tät or få plats = tight, större text = large, svart = black, grå = gray, mörkblå = navy, blå = blue, grön = green, mörkgrön = dark green, brun = brown, röd = red, mörkröd = dark red, rosa = pink, lila = purple, klassisk = classic serif, teknisk = technical, sidokolumn = sidebar, tidslinje = timeline, stort namn = headline";
const print = (answer) =>
  `{${Object.entries(answer)
    .map(([key, value]) => `"${key}": "${value}"`)
    .join(", ")}}`;

export function buildMessages({ wish, avoid = [] }) {
  const allowed = choices(avoid);
  const system = [
    "You choose a CV design that fits the wish. The wish is in Swedish or English. Answer with JSON.",
    `templateId: ${TEMPLATES.filter((t) => allowed.templateId.includes(t.id))
      .map((t) => `${t.id} (${t.summary})`)
      .join("; ")}.`,
    `color: ${allowed.color.join(", ")}. Use the color in the wish if there is one.`,
    `fonts: ${allowed.fonts.join(", ")}.`,
    "spacing: tight, normal or airy. textSize: small, normal or large.",
    `Swedish words: ${SWEDISH}.`,
  ].join("\n");
  return [
    { role: "system", content: system },
    ...EXAMPLES.flatMap(([text, answer]) => [
      { role: "user", content: text },
      { role: "assistant", content: print(answer) },
    ]),
    { role: "user", content: wish },
  ];
}

// Accepts exactly one flat JSON object with known keys and known values. Everything else is refused.
export function parsePatch(answer, allowed) {
  let patch;
  try {
    patch = JSON.parse(answer);
  } catch {
    return { error: "not JSON" };
  }
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return { error: "not an object" };
  const keys = Object.keys(patch);
  if (!keys.length) return { error: "empty" };
  for (const key of keys) {
    if (!Object.hasOwn(allowed, key)) return { error: `unknown key ${key}` };
    if (!allowed[key].includes(patch[key])) return { error: `value not allowed for ${key}` };
  }
  return { patch };
}

// Turn a checked answer into a full design, then correct anything that would be hard to read.
export function applyPatch(design, patch) {
  const { templateId = design.templateId, color, spacing = "normal", textSize = "normal", fonts } = patch;
  const { marginMm, sectionGapPt, itemGapPt, fontSizePt } = templateById(templateId).look;
  const next = {
    ...switchTemplate(design, templateId),
    ...{ marginMm, sectionGapPt, itemGapPt, fontSizePt },
    ...SPACING[spacing],
    ...TEXT_SIZE[textSize],
  };
  if (color) next.accentColor = PALETTE[color];
  if (fonts) [next.headingFont, next.bodyFont] = FONT_PAIRS[fonts];
  const notes = [];
  if (next.fontSizePt < MIN_TEXT_PT) {
    next.fontSizePt = MIN_TEXT_PT;
    notes.push(`Text size raised to ${MIN_TEXT_PT} pt`);
  }
  for (const key of ["accentColor", "textColor", "mutedColor"]) {
    const readable = readableOnWhite(next[key]);
    if (readable === next[key].toUpperCase()) continue;
    next[key] = readable;
    notes.push(
      key === "accentColor" ? "Accent color darkened so it can be read" : "Text color darkened so it can be read",
    );
  }
  if (designWarnings(next).some((w) => w.key === "sidebarColor")) {
    next.sidebarColor = templateById(templateId).look.sidebarColor;
    notes.push("Side color replaced so the text can be read");
  }
  return { design: next, notes: [...new Set(notes)] };
}
