// Plain calculations that warn about hard-to-read designs.

const channel = (hex, at) => {
  const c = parseInt(hex.slice(at, at + 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
export const luminance = (hex) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);

export function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

export const MIN_CONTRAST = 4.5;
export const MIN_TEXT_PT = 9;
export const isHex = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

// Darken a color step by step until it can be read on white.
export function readableOnWhite(hex) {
  let rgb = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  let out = hex.toUpperCase();
  while (contrast(out, "#FFFFFF") < MIN_CONTRAST) {
    rgb = rgb.map((c) => Math.floor(c * 0.94));
    out = `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  }
  return out;
}

export function designWarnings(design) {
  const warnings = [];
  const check = (key, label) => {
    const ratio = contrast(design[key], "#FFFFFF");
    if (ratio < MIN_CONTRAST) {
      warnings.push({
        key,
        text: `${label} is hard to read on white paper (${ratio.toFixed(1)}:1). Aim for ${MIN_CONTRAST}:1 or more.`,
      });
    }
  };
  check("textColor", "Text color");
  check("mutedColor", "Secondary text color");
  check("accentColor", "Accent color");
  if (design.templateId === "sidebar" && design.columns !== "single") {
    // The layout engine switches to white text on dark side columns.
    const dark = luminance(design.sidebarColor) < 0.32;
    const ratio = Math.min(
      contrast(dark ? "#FFFFFF" : design.textColor, design.sidebarColor),
      contrast(dark ? "#D4DAE4" : design.mutedColor, design.sidebarColor),
    );
    if (ratio < MIN_CONTRAST) {
      warnings.push({
        key: "sidebarColor",
        text: `Text on the side column is hard to read (${ratio.toFixed(1)}:1). Pick a lighter or darker side color.`,
      });
    }
  }
  if (design.fontSizePt < MIN_TEXT_PT) {
    warnings.push({ key: "fontSizePt", text: `Text under ${MIN_TEXT_PT} pt is hard to read when printed.` });
  }
  return warnings;
}

const URL_START = /^(https?:\/\/|mailto:|tel:)/i;

// "example.com/me" becomes "https://example.com/me". Anything else is left for the user to fix.
export function tidyUrl(raw) {
  const value = raw.trim();
  if (!value || URL_START.test(value)) return value;
  return /^[^\s/:]+\.[^\s/:]{2,}(\/\S*)?$/.test(value) ? `https://${value}` : value;
}
export const isUsableUrl = (value) => value === "" || (URL_START.test(value) && !/\s/.test(value));
