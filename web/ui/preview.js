// Center: the CV as real pages. The pages and the PDF come from the same layout.
import { button, h, iconButton } from "./dom.js";

const PX_PER_PT = 96 / 72;
const ZOOM_STEPS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2];

export async function pageImage(svg, alt) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const image = h("img", { src: url, alt, class: "page" });
  // An SVG inside an <img> cannot run scripts or load anything.
  await image.decode().catch(() => {});
  image.release = () => URL.revokeObjectURL(url);
  return image;
}

export function createPreview(container) {
  const pages = h("div", { class: "pages" });
  const count = h("span", { class: "page-count" });
  const percent = h("span", { class: "percent" });
  const notice = h("div", { class: "page-notice", role: "status" });
  const status = h("p", { class: "stage-status", role: "status" }, "Starting the layout engine");
  const stage = h("div", { class: "stage", tabindex: "0", role: "region", "aria-label": "CV preview" }, status, pages);

  let zoom = null; // null means "fit the width"
  let shown = 0;
  let dismissed = 0;
  let turn = 0;

  function applyZoom() {
    const first = pages.querySelector("img");
    if (!first) return;
    const natural = first.naturalWidth || 595 * PX_PER_PT;
    const room = stage.clientWidth - 48;
    const width = zoom ? natural * zoom : Math.min(room, natural * 1.15);
    pages.style.setProperty("--page-width", `${Math.round(width)}px`);
    percent.textContent = `${Math.round((width / natural) * 100)}%`;
  }

  function changeZoom(direction) {
    const current = parseInt(percent.textContent, 10) / 100;
    const next =
      direction > 0 ? ZOOM_STEPS.find((z) => z > current + 0.01) : ZOOM_STEPS.findLast((z) => z < current - 0.01);
    if (next) zoom = next;
    applyZoom();
  }

  function drawNotice() {
    if (shown < 2) dismissed = 0;
    if (shown < 2 || shown === dismissed) return notice.replaceChildren();
    notice.replaceChildren(
      h(
        "p",
        {},
        h("strong", {}, `Page ${shown} has started.`),
        ` Your CV is now ${shown} pages. For fewer pages, lower the text size, margins or spacing.`,
      ),
      button("Got it", () => {
        dismissed = shown;
        drawNotice();
      }),
    );
  }

  container.append(
    h(
      "div",
      { class: "stage-bar" },
      count,
      h(
        "div",
        { class: "zoom", role: "group", "aria-label": "Zoom" },
        iconButton("minus", "Zoom out", () => changeZoom(-1)),
        percent,
        iconButton("plus", "Zoom in", () => changeZoom(1)),
        button("Fit", () => ((zoom = null), applyZoom())),
      ),
    ),
    notice,
    stage,
  );
  new ResizeObserver(applyZoom).observe(stage);

  return {
    setStatus(text) {
      status.textContent = text;
      status.hidden = !text;
    },
    setBusy: (busy) => stage.setAttribute("aria-busy", String(busy)),
    async show({ svgs }) {
      const mine = ++turn;
      const images = await Promise.all(
        svgs.map((svg, i) => pageImage(svg, `Page ${i + 1} of ${svgs.length} of your CV`)),
      );
      if (mine !== turn) return images.forEach((image) => image.release());
      pages.querySelectorAll("img").forEach((image) => image.release());
      pages.replaceChildren(
        ...images.flatMap((image, i) =>
          i ? [h("p", { class: "page-break" }, `Page ${i + 1} starts here`), image] : [image],
        ),
      );
      if (svgs.length > shown) dismissed = Math.min(dismissed, shown);
      shown = svgs.length;
      count.textContent = shown === 1 ? "1 page" : `${shown} pages`;
      count.classList.toggle("warn", shown > 1);
      this.setStatus("");
      applyZoom();
      drawNotice();
    },
    clear() {
      turn++;
      pages.querySelectorAll("img").forEach((image) => image.release());
      pages.replaceChildren();
      shown = 0;
      drawNotice();
    },
  };
}
