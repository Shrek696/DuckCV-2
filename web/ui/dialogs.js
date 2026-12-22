// Privacy, licenses and the "Delete everything" question.
import { button, h, iconButton } from "./dom.js";

function show(title, body, actions = []) {
  const dialog = h(
    "dialog",
    { "aria-labelledby": "dialog-title", onclose: () => dialog.remove() },
    h(
      "div",
      { class: "dialog-head" },
      h("h2", { id: "dialog-title" }, title),
      iconButton("close", "Close", () => dialog.close()),
    ),
    h("div", { class: "dialog-body" }, body),
    actions.length > 0 && h("div", { class: "dialog-actions" }, actions),
  );
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

const p = (...text) => h("p", {}, ...text);
const link = (href, text) => h("a", { href, target: "_blank", rel: "noreferrer" }, text);

export const showPrivacy = () =>
  show("Privacy", [
    p(
      "Your CV text and photo never leave your device. DuckCV has no accounts, ads, cookies or analytics, and no server that receives your CV.",
    ),
    h("h3", {}, "What is saved"),
    p(
      "Your CV, your design and any extra fonts are saved in this browser. The AI model is saved too, if you download it. Delete everything removes all of it.",
    ),
    h("h3", {}, "What is downloaded"),
    h(
      "ul",
      {},
      h("li", {}, "The website itself, from GitHub Pages. GitHub logs visits, including IP addresses."),
      h("li", {}, "An extra font, from Fontsource at cdn.jsdelivr.net, only when you press Download next to it."),
      h("li", {}, "The design agent's AI model, from huggingface.co, only when you press Download model."),
    ),
    p("Those servers see your IP address and which file you asked for. They never get your CV."),
    p("On a shared computer, press Delete everything when you are done."),
  ]);

export const showLicenses = () =>
  show("Licenses", [
    p("DuckCV is free and open source under the MIT license. It was built with AI tools."),
    p("The layout engine is Typst (Apache-2.0). The included fonts use the SIL Open Font License 1.1."),
    h(
      "ul",
      {},
      h("li", {}, link("./THIRD_PARTY.md", "Everything DuckCV uses, with sources")),
      h("li", {}, link("./THIRD_PARTY_NOTICES.txt", "Full license texts")),
      h("li", {}, link("https://github.com/Shrek696/DuckCV-2", "Source code on GitHub")),
    ),
    p("CVs you make are yours. DuckCV adds no watermark."),
  ]);

export function askToDelete(onconfirm) {
  const dialog = show(
    "Delete everything?",
    [
      p("This removes your CV, photo, design, extra fonts and the AI model from this browser. You cannot undo it."),
      p("Files you have already downloaded stay on your computer."),
    ],
    [
      button("Keep my CV", () => dialog.close()),
      button(
        "Delete everything",
        async () => {
          dialog.close();
          await onconfirm();
        },
        { class: "btn danger" },
      ),
    ],
  );
}
