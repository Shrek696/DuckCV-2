// Right panel: how the CV looks. Nothing in here can change the text.
import { COLUMNS, HEADERS, LIMITS, PAPERS, TEMPLATES, startingDesign, switchTemplate } from "../data/templates.js";
import { designWarnings } from "../state/checks.js";
import { button, h, radioGroup, redraw } from "./dom.js";

const SLIDERS = {
  fontSizePt: ["Text size", (v) => `${v} pt`],
  headingScale: ["Heading size", (v) => `${Math.round(v * 100)}%`],
  marginMm: ["Page margins", (v) => `${v} mm`],
  sectionGapPt: ["Space between sections", (v) => `${v} pt`],
  itemGapPt: ["Space between entries", (v) => `${v} pt`],
};
const COLORS = {
  accentColor: "Accent",
  textColor: "Text",
  mutedColor: "Secondary text",
  sidebarColor: "Side column",
};

export function createDesignPanel(container, { store, fonts, openFontPicker }) {
  const warningBox = h("div", { class: "warnings", role: "status" });

  function slider(key, design) {
    const [label, format] = SLIDERS[key];
    const [min, max, step] = LIMITS[key];
    const output = h("output", { for: `design-${key}` }, format(design[key]));
    const input = h("input", {
      type: "range",
      id: `design-${key}`,
      min,
      max,
      step,
      value: design[key],
      "aria-valuetext": format(design[key]),
      "data-focus": `design-${key}`,
      oninput: () => {
        const value = Number(input.value);
        output.textContent = format(value);
        input.setAttribute("aria-valuetext", format(value));
        store.setDesign({ [key]: value }, { key: `design-${key}`, typing: true });
      },
    });
    return h("div", { class: "slider" }, h("label", { for: `design-${key}` }, label), output, input);
  }

  function color(key, design) {
    const input = h("input", {
      type: "color",
      id: `design-${key}`,
      value: design[key].toLowerCase(),
      "data-focus": `design-${key}`,
      oninput: () => {
        code.textContent = input.value.toUpperCase();
        store.setDesign({ [key]: input.value.toUpperCase() }, { key: `design-${key}`, typing: true });
      },
    });
    const code = h("span", { class: "color-code" }, design[key]);
    return h("div", { class: "color" }, input, h("label", { for: `design-${key}` }, COLORS[key], code));
  }

  const fontButton = (key, label, design) =>
    h(
      "div",
      { class: "font-row" },
      h("span", { id: `label-${key}` }, label),
      h(
        "button",
        {
          type: "button",
          class: "font-button",
          id: `design-${key}`,
          "aria-labelledby": `label-${key} design-${key}`,
          "data-focus": `design-${key}`,
          onclick: () => openFontPicker(key),
        },
        design[key],
        !fonts.has(design[key]) && h("span", { class: "tag warn" }, "Missing"),
      ),
    );

  const templateGrid = (design) =>
    h(
      "div",
      { class: "template-grid", role: "group", "aria-label": "Template" },
      TEMPLATES.map((t) =>
        h(
          "button",
          {
            type: "button",
            class: "template",
            "aria-pressed": String(t.id === design.templateId),
            title: t.summary,
            "data-focus": `template-${t.id}`,
            onclick: () => store.replace({ ...store.get(), design: switchTemplate(store.get().design, t.id) }),
          },
          h("img", { src: `./assets/templates/${t.id}.webp`, alt: "", width: 420, height: 594, loading: "lazy" }),
          h("span", {}, t.name),
        ),
      ),
    );

  function drawWarnings() {
    warningBox.replaceChildren(...designWarnings(store.get().design).map(({ text }) => h("p", {}, text)));
  }

  function draw() {
    const { design } = store.get();
    const set = (key) => (value) => store.setDesign({ [key]: value });
    redraw(container, () => [
      h("h2", { class: "sr-only" }, "Design"),
      h("h3", {}, "Template"),
      templateGrid(design),
      h("h3", {}, "Fonts"),
      fontButton("headingFont", "Headings", design),
      fontButton("bodyFont", "Text", design),
      slider("fontSizePt", design),
      slider("headingScale", design),
      h("h3", {}, "Colors"),
      h(
        "div",
        { class: "colors" },
        Object.keys(COLORS).map((key) => color(key, design)),
      ),
      h("p", { class: "note" }, "Side column is used by the Sidebar template."),
      warningBox,
      h("h3", {}, "Page"),
      radioGroup("Paper", "paper", PAPERS, design.paper, set("paper")),
      radioGroup("Columns", "columns", COLUMNS, design.columns, set("columns")),
      radioGroup("Header", "headerStyle", HEADERS, design.headerStyle, set("headerStyle")),
      slider("marginMm", design),
      slider("sectionGapPt", design),
      slider("itemGapPt", design),
      button("Reset to template", () => store.setDesign(startingDesign(design.templateId, design.paper))),
    ]);
    drawWarnings();
  }

  store.subscribe((_, { typing }) => (typing ? drawWarnings() : draw()));
  return { draw };
}
