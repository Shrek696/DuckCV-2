// The 12 templates and the look each one starts with. The layouts live in src/templates/.

export const PAPERS = [
  ["a4", "A4"],
  ["us-letter", "US Letter"],
];
export const COLUMNS = [
  ["auto", "Template"],
  ["single", "One"],
  ["two-left", "Two, narrow left"],
  ["two-right", "Two, narrow right"],
];
export const HEADERS = [
  ["auto", "Template"],
  ["left", "Left"],
  ["centered", "Centered"],
  ["split", "Name left, contact right"],
  ["banner", "Color band"],
  ["minimal", "Plain"],
];

// min, max, step. The Rust schema enforces the same limits.
export const LIMITS = {
  fontSizePt: [8.5, 15, 0.5],
  headingScale: [1, 1.6, 0.05],
  marginMm: [8, 32, 1],
  sectionGapPt: [4, 28, 1],
  itemGapPt: [2, 20, 1],
};
export const COLOR_KEYS = ["accentColor", "textColor", "mutedColor", "sidebarColor"];

const BASE = {
  headingFont: "Inter",
  bodyFont: "Inter",
  fontSizePt: 10,
  headingScale: 1.2,
  accentColor: "#1B4965",
  textColor: "#16181D",
  mutedColor: "#525866",
  sidebarColor: "#F3F5F8",
  columns: "auto",
  marginMm: 16,
  sectionGapPt: 14,
  itemGapPt: 8,
  headerStyle: "auto",
};

const template = (id, name, summary, look) => ({ id, name, summary, look: { ...BASE, ...look } });

export const TEMPLATES = [
  template("stockholm", "Stockholm", "Calm single column with thin rules", {}),
  template("atelier", "Atelier", "Classic serif with a narrow side column", {
    headingFont: "EB Garamond",
    bodyFont: "EB Garamond",
    fontSizePt: 11,
    accentColor: "#7A2E2E",
  }),
  template("gridline", "Gridline", "Swiss grid with headings in the margin", {
    headingFont: "Work Sans",
    bodyFont: "Work Sans",
    fontSizePt: 9.5,
    accentColor: "#B3122A",
  }),
  template("banner", "Banner", "Full-width color band at the top", {
    headingFont: "Plus Jakarta Sans",
    bodyFont: "Plus Jakarta Sans",
    fontSizePt: 9.5,
    accentColor: "#14532D",
  }),
  template("sidebar", "Sidebar", "Dark side column from top to bottom", {
    headingFont: "DM Sans",
    bodyFont: "DM Sans",
    accentColor: "#A8480B",
    sidebarColor: "#1E2A3A",
  }),
  template("academic", "Academic", "Centered serif for long histories", {
    headingFont: "Libre Baskerville",
    bodyFont: "Source Serif 4",
    accentColor: "#3F3F46",
    headingScale: 1.1,
  }),
  template("monospace", "Monospace", "Technical, with code-style headings", {
    headingFont: "JetBrains Mono",
    bodyFont: "IBM Plex Sans",
    accentColor: "#0F766E",
  }),
  template("split", "Split", "Wide story with facts on the right", {
    headingFont: "Space Grotesk",
    bodyFont: "Public Sans",
    accentColor: "#1D4ED8",
  }),
  template("minimal", "Minimal", "White space and nothing else", {
    headingFont: "Outfit",
    bodyFont: "Albert Sans",
    accentColor: "#27272A",
    marginMm: 15,
    sectionGapPt: 11,
  }),
  template("timeline", "Timeline", "Dates along a vertical line", {
    headingFont: "Rubik",
    bodyFont: "Rubik",
    fontSizePt: 9.5,
    accentColor: "#A3195B",
  }),
  template("compact", "Compact", "Fits a lot on one page", {
    headingFont: "Barlow",
    bodyFont: "Barlow",
    accentColor: "#334155",
  }),
  template("headline", "Headline", "Your name, very large", {
    headingFont: "Archivo",
    bodyFont: "Archivo",
    accentColor: "#B83A14",
  }),
];

export const templateById = (id) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

export const startingDesign = (id = "stockholm", paper = "a4") => {
  const t = templateById(id);
  return { templateId: t.id, ...t.look, paper };
};

// Move to another template. Settings the user changed by hand are kept; the rest follow the template.
export function switchTemplate(design, id) {
  const from = templateById(design.templateId).look;
  const to = templateById(id).look;
  const next = { ...design, templateId: templateById(id).id };
  for (const key of Object.keys(to)) if (design[key] === from[key]) next[key] = to[key];
  return next;
}
