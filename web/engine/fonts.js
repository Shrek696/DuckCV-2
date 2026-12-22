// Fonts come from three places: files in this site, Fontsource (only after a click), and the
// user's own files. Downloaded and uploaded fonts are kept in IndexedDB on the device.
import { loadFonts, removeFont, saveFont } from "../state/storage.js";

const FALLBACK = "Inter";
export const FONT_HOST = "cdn.jsdelivr.net";
export const MAX_FONT_BYTES = 15 * 1024 * 1024;

async function fetchBytes(url) {
  const response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok) throw new Error(`The font could not be downloaded (${response.status}).`);
  return response.arrayBuffer();
}

export async function createFonts(engine) {
  const manifest = await (await fetch("./assets/fonts/manifest.json")).json();
  const bundled = manifest.families;
  let saved = await loadFonts().catch(() => []);
  let catalog = null;
  let loads = new Map(); // family -> promise, for the current worker

  const find = (family) => saved.find((f) => f.family === family) ?? bundled.find((f) => f.family === family);

  // A font file is { bytes, extended }. `extended` marks the second Fontsource file.
  const nameFor = (family, file) => (family && file.extended ? `${family} Latin Extended` : family);

  async function register(font) {
    const files =
      font.data ?? (await Promise.all(font.files.map(async (file) => ({ bytes: await fetchBytes(file.path) }))));
    for (const [i, file] of files.entries())
      await engine.call("registerFont", `${font.id}/${i}`, nameFor(font.family, file), file.bytes);
  }

  function load(family) {
    if (!loads.has(family)) {
      const font = find(family);
      const promise = font ? register(font) : Promise.reject(new Error(`"${family}" is not on this device.`));
      promise.catch(() => loads.delete(family));
      loads.set(family, promise);
    }
    return loads.get(family);
  }

  // Check the files in the engine first, then save them. A broken font is never saved.
  async function add(font) {
    let { family = "" } = font;
    try {
      for (const [i, file] of font.data.entries()) {
        const info = await engine.call("registerFont", `${font.id}/${i}`, nameFor(family, file), file.bytes);
        family ||= info.families[0];
      }
    } catch (error) {
      for (const i of font.data.keys()) await engine.call("removeFont", `${font.id}/${i}`).catch(() => {});
      throw error;
    }
    const complete = { ...font, family };
    await saveFont(complete);
    saved = [...saved.filter((f) => f.id !== complete.id), complete];
    loads.set(family, Promise.resolve());
    return family;
  }

  return {
    bundled,
    saved: () => saved,
    has: (family) => Boolean(find(family)),

    // Load what a design needs. Returns the families that are missing on this device.
    async ensure(families) {
      await load(FALLBACK);
      const missing = [];
      for (const family of new Set(families)) {
        try {
          await load(family);
        } catch {
          missing.push(family);
        }
      }
      return missing;
    },

    async catalog() {
      catalog ??= await (await fetch("./web/data/fontsource-catalog.json")).json();
      return catalog;
    },

    async download(entry) {
      const variants = ["400-normal", entry.bold && "700-normal", entry.italic && "400-italic"].filter(Boolean);
      const base = `https://${FONT_HOST}/fontsource/fonts/${entry.id}@${entry.version}`;
      const subsets = entry.latinExt ? ["latin", "latin-ext"] : ["latin"];
      const wanted = subsets.flatMap((subset) => variants.map((variant) => ({ subset, variant })));
      const data = await Promise.all(
        wanted.map(async ({ subset, variant }) => ({
          bytes: await fetchBytes(`${base}/${subset}-${variant}.ttf`),
          extended: subset === "latin-ext",
        })),
      );
      return add({
        id: `fontsource/${entry.id}`,
        family: entry.family,
        source: "Fontsource",
        license: entry.license,
        data,
      });
    },

    async upload(file) {
      if (file.size > MAX_FONT_BYTES) throw new Error("That font is larger than 15 MB.");
      const data = [{ bytes: await file.arrayBuffer() }];
      return add({ id: `upload/${crypto.randomUUID()}`, source: "Your file", license: "", data });
    },

    async remove(font) {
      const files = font.data.length;
      for (let i = 0; i < files; i++) await engine.call("removeFont", `${font.id}/${i}`);
      await removeFont(font.id);
      saved = saved.filter((f) => f.id !== font.id);
      loads.delete(font.family);
    },

    // The worker was replaced: every font has to be registered again.
    forgetLoaded: () => (loads = new Map()),
    forgetSaved: () => (saved = []),
  };
}
