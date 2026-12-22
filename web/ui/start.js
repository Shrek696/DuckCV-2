// The first page: pick one of the 12 templates.
import { TEMPLATES } from "../data/templates.js";
import { button, h, radioGroup } from "./dom.js";
import { showLicenses, showPrivacy } from "./dialogs.js";

export function createStart(container, { hasDraft, onContinue, onOpenFile, onPick }) {
  let startWith = "example";

  function draw() {
    const draft = hasDraft();
    container.replaceChildren(
      h(
        "div",
        { class: "start-head" },
        h("h1", {}, "Design your own CV.", h("br"), h("em", {}, "Completely free.")),
        h(
          "div",
          { class: "start-side" },
          h(
            "p",
            {},
            "Pick a template, write your CV, change the design and download the PDF. Your text stays on your device.",
          ),
          h(
            "div",
            { class: "row" },
            draft && button("Continue your CV", onContinue, { class: "btn primary" }),
            button("Open a saved file", onOpenFile),
          ),
        ),
      ),
      h(
        "div",
        { class: "start-bar" },
        h("h2", {}, draft ? "Switch to another template" : "Choose a template"),
        draft
          ? h("p", {}, "Your text comes along.")
          : radioGroup(
              "Start with",
              "start-with",
              [
                ["example", "Example text"],
                ["empty", "Empty CV"],
              ],
              startWith,
              (value) => (startWith = value),
            ),
      ),
      h(
        "ul",
        { class: "sheets" },
        TEMPLATES.map((t) =>
          h(
            "li",
            {},
            h(
              "button",
              {
                type: "button",
                class: "sheet",
                onclick: () => onPick(t.id, startWith),
                "aria-label": `${t.name}. ${t.summary}`,
              },
              h("img", { src: `./assets/templates/${t.id}.webp`, alt: "", width: 420, height: 594 }),
              h("strong", {}, t.name),
              h("span", {}, t.summary),
            ),
          ),
        ),
      ),
      h(
        "footer",
        { class: "start-foot" },
        h("p", {}, "The person in the examples is invented."),
        h(
          "nav",
          { "aria-label": "About" },
          button("Privacy", showPrivacy, { class: "link" }),
          button("Licenses", showLicenses, { class: "link" }),
          h("a", { href: "https://github.com/Shrek696/DuckCV-2" }, "GitHub"),
          h("a", { href: "https://shrek696.github.io/DuckPDF/" }, "DuckPDF"),
        ),
      ),
    );
  }
  return { draw };
}
