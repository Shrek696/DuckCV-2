// Choose a font: included, already on this device, or one of about 2,200 open fonts.
import { FONT_HOST } from "../engine/fonts.js";
import { button, h, iconButton, pickFile, toast } from "./dom.js";

const MAX_RESULTS = 40;

export function createFontPicker({ store, fonts }) {
  let target = "bodyFont";
  let catalog = [];
  const list = h("div", { class: "font-list" });
  const search = h("input", {
    type: "search",
    id: "font-search",
    placeholder: "Search by name",
    autocomplete: "off",
    oninput: () => draw(),
  });
  const heading = h("h2", { id: "font-title" });
  const dialog = h(
    "dialog",
    { class: "font-dialog", "aria-labelledby": "font-title" },
    h(
      "div",
      { class: "dialog-head" },
      heading,
      iconButton("close", "Close", () => dialog.close()),
    ),
    h("label", { for: "font-search", class: "sr-only" }, "Search fonts"),
    search,
    list,
    h(
      "div",
      { class: "font-upload" },
      h("p", {}, "Have your own font? Only use one you have the right to use. It stays on this device."),
      button("Upload TTF or OTF", upload),
    ),
  );
  document.body.append(dialog);

  function choose(family) {
    store.setDesign({ [target]: family });
    dialog.close();
  }

  async function upload() {
    const file = await pickFile(".ttf,.otf,font/ttf,font/otf");
    if (!file) return;
    try {
      choose(await fonts.upload(file));
    } catch (error) {
      dialog.close();
      toast(`${file.name} was not added. ${error.message}`, { warn: true });
    }
  }

  async function download(entry, node) {
    node.disabled = true;
    node.textContent = "Downloading";
    try {
      choose(await fonts.download(entry));
    } catch (error) {
      node.disabled = false;
      node.textContent = "Download";
      dialog.close();
      toast(`${entry.family} was not added. ${error.message}`, { warn: true });
    }
  }

  const localRow = (font, extra) => {
    const current = store.get().design[target] === font.family;
    return h(
      "li",
      {},
      h(
        "button",
        { type: "button", class: "font-choice", "aria-pressed": String(current), onclick: () => choose(font.family) },
        font.files
          ? h("img", { src: `./assets/fonts/previews/${font.id}.webp`, alt: font.family, height: 24, loading: "lazy" })
          : h("span", {}, font.family),
        h("small", {}, extra),
      ),
      font.data &&
        iconButton("trash", `Remove ${font.family}`, async () => {
          await fonts.remove(font);
          draw();
          store.setDesign({}); // Lay out again without the font.
        }),
    );
  };

  function draw() {
    const query = search.value.trim().toLowerCase();
    const matches = (font) => font.family.toLowerCase().includes(query);
    const saved = fonts.saved().filter(matches);
    const bundled = fonts.bundled.filter(matches);
    const known = new Set(fonts.saved().map((f) => f.family));
    const remote = query ? catalog.filter((f) => matches(f) && !known.has(f.family)) : [];
    list.replaceChildren(
      ...[
        saved.length && h("h3", {}, "On this device"),
        saved.length &&
          h(
            "ul",
            {},
            saved.map((f) => localRow(f, [f.source, f.license].filter(Boolean).join(", "))),
          ),
        bundled.length && h("h3", {}, "Included"),
        bundled.length &&
          h(
            "ul",
            {},
            bundled.map((f) => localRow(f, f.category)),
          ),
        h("h3", {}, "More open fonts"),
        h(
          "p",
          { class: "note" },
          query
            ? `Download gets the font files from Fontsource at ${FONT_HOST}. That server sees your IP address and which font you chose, never your CV.`
            : `Search ${catalog.length.toLocaleString("en")} more fonts. Searching happens on this device.`,
        ),
        query && !remote.length && h("p", { class: "note" }, "No other open font has that name."),
        remote.length > 0 &&
          h(
            "ul",
            {},
            remote.slice(0, MAX_RESULTS).map((entry) => {
              const get = button("Download", () => download(entry, get), { "aria-label": `Download ${entry.family}` });
              return h(
                "li",
                { class: "font-remote" },
                h(
                  "span",
                  {},
                  entry.family,
                  h("small", {}, `${entry.category}, ${entry.license}${entry.latinExt ? "" : ", basic Latin only"}`),
                ),
                get,
              );
            }),
          ),
        remote.length > MAX_RESULTS &&
          h("p", { class: "note" }, `${remote.length - MAX_RESULTS} more. Type more of the name.`),
      ].filter(Boolean),
    );
  }

  return async function open(key) {
    target = key;
    heading.textContent = key === "headingFont" ? "Font for headings" : "Font for text";
    search.value = "";
    draw();
    dialog.showModal();
    list.scrollTop = 0;
    catalog = await fonts.catalog().catch(() => []);
    draw();
  };
}
