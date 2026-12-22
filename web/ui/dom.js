// Small helpers for building the page. Text is always set as text, never as HTML.

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "class") node.className = value;
    else if (key === "value" || key === "checked" || key === "selected") node[key] = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

const SVG = "http://www.w3.org/2000/svg";
// Drawn for DuckCV on a 20 by 20 grid.
const ICONS = {
  undo: "M7 4 3 8l4 4M3 8h8.5a4.5 4.5 0 0 1 0 9H8",
  redo: "m13 4 4 4-4 4M17 8H8.5a4.5 4.5 0 0 0 0 9H12",
  up: "m5 12 5-5 5 5",
  down: "m5 8 5 5 5-5",
  eye: "M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10ZM10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  hidden: "M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10ZM3.5 16.5l13-13",
  trash: "M4 6h12M8 6V3.5h4V6M5.5 6l.8 10.5h7.400L14.5 6",
  plus: "M10 4v12M4 10h12",
  minus: "M4 10h12",
  download: "M10 3v9M6 8.5l4 4 4-4M3.5 16.5h13",
  open: "M3 16V4.5h5l1.5 2H17V16H3Z",
  save: "M4 3.5h9.5L16.5 6.5v10h-13v-13ZM7 3.5V8h5.5V3.5M7 16.5V12h6v4.5",
  close: "m5 5 10 10M15 5 5 15",
};

export function icon(name) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "icon");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", ICONS[name]);
  svg.append(path);
  return svg;
}

export const button = (label, onclick, props = {}) =>
  h("button", { type: "button", class: "btn", onclick, ...props }, label);

export const iconButton = (name, label, onclick, props = {}) =>
  h("button", { type: "button", class: "icon-btn", "aria-label": label, title: label, onclick, ...props }, icon(name));

export const radioGroup = (label, name, options, current, onchange) =>
  h(
    "fieldset",
    { class: "choice" },
    h("legend", {}, label),
    h(
      "div",
      { class: "choice-row" },
      options.map(([value, text]) =>
        h(
          "label",
          {},
          h("input", {
            type: "radio",
            name,
            value,
            checked: value === current,
            onchange: () => onchange(value),
            "data-focus": `${name}-${value}`,
          }),
          h("span", {}, text),
        ),
      ),
    ),
  );

// Rebuild a panel without losing the keyboard position or the scroll position.
export function redraw(container, build) {
  const focus = container.contains(document.activeElement) ? document.activeElement.dataset.focus : null;
  const { scrollTop } = container;
  container.replaceChildren(...build());
  container.scrollTop = scrollTop;
  if (focus) container.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}

export function saveFile(bytes, name, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function pickFile(accept) {
  return new Promise((resolve) => {
    const input = h("input", { type: "file", accept });
    input.onchange = () => resolve(input.files[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

let toastTimer = 0;
export function toast(text, { action = null, onaction = null, warn = false } = {}) {
  const region = document.getElementById("toast");
  clearTimeout(toastTimer);
  const hide = () => region.replaceChildren();
  region.replaceChildren(
    h(
      "div",
      { class: warn ? "toast warn" : "toast" },
      h("span", {}, text),
      action && button(action, () => (hide(), onaction()), { class: "btn quiet" }),
      iconButton("close", "Close message", hide),
    ),
  );
  if (!warn) toastTimer = setTimeout(hide, 8000);
}
