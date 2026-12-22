// Left panel: the text of the CV.
import { CONTACT_FIELDS, SECTION_KINDS, emptyContent, newItem, newSection } from "../data/sections.js";
import { isExample } from "../data/example.js";
import { isUsableUrl, tidyUrl } from "../state/checks.js";
import { button, h, iconButton, pickFile, redraw, toast } from "./dom.js";

const PHOTO_TYPES = "image/png,image/jpeg,image/webp";
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const toBase64 = (bytes) => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

export function createContentPanel(container, { store, engine, onDeleteEverything }) {
  const openSections = new Set(["contact"]);
  const isOpen = (section) => openSections.has(section.id) || openSections.has(section.kind);

  // Finds the same section or item again inside the copy that is being edited.
  const edit = (section, change, options) =>
    store.editContent(
      (content) =>
        change(
          content.sections.find((s) => s.id === section.id),
          content,
        ),
      options,
    );

  function field({ key, label, type = "text", half, autocomplete }, value, focusKey, write) {
    const id = `field-${focusKey}`;
    const multiline = type === "area" || type === "lines";
    const shown = type === "lines" ? value.join("\n") : value;
    const problem =
      type === "url"
        ? h(
            "p",
            { class: "field-problem", id: `${id}-problem`, hidden: isUsableUrl(value) },
            "Use a full web address, such as https://example.com",
          )
        : null;
    const input = h(multiline ? "textarea" : "input", {
      id,
      value: shown,
      rows: multiline ? (type === "lines" ? 4 : 3) : null,
      type: multiline ? null : type === "url" ? "text" : type,
      inputmode: type === "url" ? "url" : null,
      autocomplete: autocomplete ?? "off",
      spellcheck: ["email", "tel", "url"].includes(type) ? "false" : null,
      "aria-describedby": problem ? `${id}-problem` : null,
      "data-focus": focusKey,
      oninput: () => write(type === "lines" ? input.value.split("\n") : input.value, { key: focusKey, typing: true }),
    });
    if (type === "url") {
      input.addEventListener("change", () => {
        const tidy = tidyUrl(input.value);
        if (tidy !== input.value) {
          input.value = tidy;
          write(tidy, { key: focusKey, typing: true });
        }
        problem.hidden = isUsableUrl(tidy);
      });
    }
    return h("div", { class: half ? "field half" : "field" }, h("label", { for: id }, label), input, problem);
  }

  async function addPhoto() {
    const file = await pickFile(PHOTO_TYPES);
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES)
      return toast("That photo is larger than 10 MB. Choose a smaller one.", { warn: true });
    try {
      const png = await engine.call("processPhoto", await file.arrayBuffer());
      store.editContent((content) => (content.contact.photoDataUrl = `data:image/png;base64,${toBase64(png)}`));
    } catch {
      toast("That photo could not be read. Use a PNG, JPEG or WebP image.", { warn: true });
    }
  }

  function photoFields(contact) {
    const toggle = h("input", {
      type: "checkbox",
      checked: contact.photoEnabled,
      "data-focus": "photo-toggle",
      onchange: () => store.editContent((content) => (content.contact.photoEnabled = toggle.checked)),
    });
    return h(
      "div",
      { class: "photo" },
      h("label", { class: "check" }, toggle, h("span", {}, "Show a photo")),
      contact.photoEnabled &&
        h(
          "div",
          { class: "photo-row" },
          contact.photoDataUrl && h("img", { src: contact.photoDataUrl, alt: "Your photo", width: 56, height: 56 }),
          button(contact.photoDataUrl ? "Change photo" : "Choose photo", addPhoto, { "data-focus": "photo-pick" }),
          contact.photoDataUrl &&
            button("Remove", () => store.editContent((content) => (content.contact.photoDataUrl = "")), {
              class: "btn quiet",
            }),
        ),
      contact.photoEnabled &&
        h("p", { class: "note" }, "The photo stays on this device. Location and camera details are removed."),
    );
  }

  const contactFields = (contact) => [
    ...CONTACT_FIELDS.map((spec) =>
      field(spec, contact[spec.key], `contact-${spec.key}`, (value, options) =>
        store.editContent((content) => (content.contact[spec.key] = value), options),
      ),
    ),
    photoFields(contact),
  ];

  function itemCard(section, item, index) {
    const kind = SECTION_KINDS[section.kind];
    const name = item.title || `${kind.item[0].toUpperCase()}${kind.item.slice(1)} ${index + 1}`;
    const move = (by) =>
      edit(section, (s) => {
        const [moved] = s.items.splice(index, 1);
        s.items.splice(index + by, 0, moved);
      });
    return h(
      "li",
      { class: "item" },
      h(
        "div",
        { class: "item-bar" },
        h("span", { class: "item-name", "data-item-name": item.id }, name),
        iconButton("up", `Move ${name} up`, () => move(-1), { disabled: index === 0, "data-focus": `${item.id}-up` }),
        iconButton("down", `Move ${name} down`, () => move(1), {
          disabled: index === section.items.length - 1,
          "data-focus": `${item.id}-down`,
        }),
        iconButton("trash", `Delete ${name}`, () => {
          edit(section, (s) => s.items.splice(index, 1));
          toast(`Deleted ${name}.`, { action: "Undo", onaction: store.undo });
        }),
      ),
      h(
        "div",
        { class: "fields" },
        kind.fields.map((spec) =>
          field(spec, item[spec.key], `${item.id}-${spec.key}`, (value, options) => {
            edit(section, (s) => (s.items.find((i) => i.id === item.id)[spec.key] = value), options);
            if (spec.key === "title")
              container.querySelector(`[data-item-name="${CSS.escape(item.id)}"]`)?.replaceChildren(value || name);
          }),
        ),
      ),
    );
  }

  function sectionBody(section, content) {
    const kind = SECTION_KINDS[section.kind];
    return h(
      "div",
      { class: "section-body", id: `body-${section.id}` },
      h(
        "div",
        { class: "fields" },
        field({ key: "title", label: "Section heading" }, section.title, `${section.id}-title`, (value, options) =>
          edit(section, (s) => (s.title = value), options),
        ),
        section.kind === "contact" && contactFields(content.contact),
        kind.text &&
          field({ key: "text", label: kind.text, type: "area" }, section.text, `${section.id}-text`, (value, options) =>
            edit(section, (s) => (s.text = value), options),
          ),
      ),
      kind.item &&
        section.items.length > 0 &&
        h(
          "ol",
          { class: "items" },
          section.items.map((item, i) => itemCard(section, item, i)),
        ),
      h(
        "div",
        { class: "section-actions" },
        kind.item &&
          button(`Add ${kind.item}`, () => {
            const item = newItem();
            edit(section, (s) => s.items.push(item));
            container.querySelector(`[data-focus="${CSS.escape(`${item.id}-title`)}"]`)?.focus();
          }),
        section.kind !== "contact" &&
          button(
            "Delete section",
            () => {
              store.editContent((c) => (c.sections = c.sections.filter((s) => s.id !== section.id)));
              toast(`Deleted ${section.title}.`, { action: "Undo", onaction: store.undo });
            },
            { class: "btn quiet" },
          ),
      ),
    );
  }

  function sectionCard(section, index, content) {
    const open = isOpen(section);
    const title = section.title.trim() || SECTION_KINDS[section.kind].name;
    const move = (by) =>
      store.editContent((c) => {
        const [moved] = c.sections.splice(index, 1);
        c.sections.splice(index + by, 0, moved);
      });
    const toggle = () => {
      if (open) {
        openSections.delete(section.id);
        openSections.delete(section.kind);
      } else openSections.add(section.id);
      draw();
    };
    return h(
      "li",
      { class: section.visible ? "section" : "section is-hidden" },
      h(
        "div",
        { class: "section-bar" },
        h(
          "button",
          {
            type: "button",
            class: "section-toggle",
            "aria-expanded": String(open),
            "aria-controls": `body-${section.id}`,
            onclick: toggle,
            "data-focus": `${section.id}-toggle`,
          },
          h("span", { class: "chevron", "aria-hidden": "true" }),
          h("span", { class: "section-name" }, title),
          !section.visible && h("span", { class: "tag" }, "Hidden"),
        ),
        iconButton("up", `Move ${title} up`, () => move(-1), {
          disabled: index === 0,
          "data-focus": `${section.id}-up`,
        }),
        iconButton("down", `Move ${title} down`, () => move(1), {
          disabled: index === content.sections.length - 1,
          "data-focus": `${section.id}-down`,
        }),
        iconButton(
          section.visible ? "eye" : "hidden",
          section.visible ? `Hide ${title}` : `Show ${title}`,
          () => edit(section, (s) => (s.visible = !s.visible)),
          {
            "data-focus": `${section.id}-visible`,
          },
        ),
      ),
      open && sectionBody(section, content),
    );
  }

  function addSection(content) {
    const kinds = Object.entries(SECTION_KINDS).filter(([kind]) => kind !== "contact");
    const select = h(
      "select",
      { id: "new-section", "data-focus": "new-section" },
      kinds.map(([kind, { name }]) => h("option", { value: kind, selected: kind === "custom" }, name)),
    );
    return h(
      "div",
      { class: "add-section" },
      h("label", { for: "new-section" }, "Add a section"),
      h(
        "div",
        { class: "row" },
        select,
        button(
          "Add",
          () => {
            const section = newSection(select.value);
            openSections.add(section.id);
            store.editContent((c) => c.sections.push(section));
            container.querySelector(`[data-focus="${CSS.escape(`${section.id}-title`)}"]`)?.focus();
          },
          { disabled: content.sections.length >= 50 },
        ),
      ),
    );
  }

  const exampleNotice = () =>
    h(
      "div",
      { class: "example-notice" },
      h(
        "p",
        {},
        h("strong", {}, "This is an example."),
        " Elin does not exist. Clear the text to write your own CV. Your design stays.",
      ),
      button("Clear the example", () => {
        store.replace({ ...store.get(), content: emptyContent() });
        container.querySelector('[data-focus="contact-fullName"]')?.focus();
      }),
    );

  function draw() {
    const { content } = store.get();
    redraw(container, () =>
      [
        h("h2", {}, "Content"),
        isExample(content) && exampleNotice(),
        h(
          "ol",
          { class: "sections" },
          content.sections.map((section, i) => sectionCard(section, i, content)),
        ),
        addSection(content),
        h(
          "div",
          { class: "your-data" },
          h("p", {}, "Your CV is saved in this browser only. Save a file if you want a backup."),
          button("Delete everything", onDeleteEverything, { class: "btn danger" }),
        ),
      ].filter(Boolean),
    );
  }

  store.subscribe((_, { typing }) => typing || draw());
  return { draw };
}
