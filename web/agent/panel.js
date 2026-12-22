// The design agent tab: download, wish, three previews, apply or discard.
import { TEMPLATES } from "../data/templates.js";
import { MODEL_CACHE } from "../state/storage.js";
import { button, h, toast } from "../ui/dom.js";
import { pageImage } from "../ui/preview.js";
import { createModelClient, isDownloaded } from "./client.js";
import { MODEL, MODEL_HOST, checkGpu } from "./models.js";
import { answerPieces, applyPatch, buildMessages, choices, parsePatch } from "./schema.js";

const IDEAS = 3;
const MAX_ATTEMPTS = 6;
const WISHES = ["Calm and Nordic, one page", "Luftig och klassisk, mörkgrön", "Bold and modern, dark red"];

export function createAgentPanel(container, { store, fonts, engine }) {
  const client = createModelClient();
  let gpu = null;
  let ready = false;
  let ideas = [];
  let run = 0; // Changes when work is cancelled, so late answers are ignored.

  const intro = () => [
    h("h2", {}, "Design agent"),
    h(
      "p",
      {},
      "Say how you want the CV to look, in Swedish or English. You get three designs to choose from. Your text is never changed, and the model never sees it.",
    ),
  ];
  const status = h("p", { role: "status", class: "note" });

  function drawUnsupported() {
    container.replaceChildren(
      ...intro(),
      h(
        "p",
        {},
        h("strong", {}, "The agent does not work in this browser."),
        " It runs an AI model on your graphics card through WebGPU, and that is not available here.",
      ),
      h(
        "p",
        { class: "note" },
        "Recent versions of Chrome and Edge on a computer usually have it. Everything else in DuckCV works as normal.",
      ),
    );
  }

  function drawOffer(saved, problem = "") {
    const size = MODEL.megabytes[gpu.dtype];
    container.replaceChildren(
      ...intro(),
      h(
        "dl",
        { class: "facts" },
        h("dt", {}, "Model"),
        h("dd", {}, MODEL.name),
        h("dt", {}, "Size"),
        h("dd", {}, `About ${size} MB`),
        h("dt", {}, "From"),
        h("dd", {}, `${MODEL_HOST}/${MODEL.repo}`),
        h("dt", {}, "License"),
        h("dd", {}, MODEL.license),
      ),
      problem && h("p", { class: "field-problem", role: "alert" }, problem),
      button(saved ? "Start the agent" : "Download model", load, { class: "btn agent" }),
      h(
        "p",
        { class: "note" },
        saved
          ? "The model is already in this browser."
          : "The download starts when you press the button. Hugging Face then sees your IP address, never your CV. The model is saved in this browser until you delete it.",
      ),
    );
  }

  async function load() {
    const mine = ++run;
    const total = MODEL.megabytes[gpu.dtype];
    const bar = h("progress", { max: total, value: 0, "aria-label": "Model download" });
    const text = h("p", { class: "note" }, "Starting");
    container.replaceChildren(
      ...intro(),
      h("p", {}, h("strong", {}, `Getting ${MODEL.name} from ${MODEL_HOST}`)),
      bar,
      text,
      button("Cancel", cancelLoad),
    );
    try {
      await client.load(MODEL, gpu.dtype, (bytes) => {
        const done = bytes / 1e6;
        bar.value = Math.min(done, total);
        text.textContent =
          done >= total * 0.99
            ? "Preparing the model on your graphics card"
            : `${Math.min(Math.round(done), total)} of ${total} MB`;
      });
      if (mine !== run) return;
      ready = true;
      drawWish();
    } catch (error) {
      if (mine !== run) return;
      client.stop();
      drawOffer(await isDownloaded(MODEL), `The model did not start. ${error.message}`);
    }
  }

  async function cancelLoad() {
    run++;
    const saved = await isDownloaded(MODEL);
    client.stop();
    if (!saved && "caches" in self) await caches.delete(MODEL_CACHE);
    drawOffer(saved);
  }

  const wish = h("textarea", {
    id: "wish",
    rows: 3,
    maxlength: 300,
    placeholder: "For example: airy, with a dark green accent",
  });
  const ideaList = h("div", { class: "ideas" });
  const discard = button("Discard all", () => clearIdeas(), { class: "btn quiet", hidden: true });
  const go = button("Make 3 designs", think, { class: "btn agent" });
  const stop = button("Stop", stopThinking, { hidden: true });

  function drawWish() {
    container.replaceChildren(
      ...intro(),
      h(
        "div",
        { class: "wish" },
        h("label", { for: "wish" }, "Your wish"),
        wish,
        h(
          "div",
          { class: "wish-examples" },
          WISHES.map((text) => button(text, () => ((wish.value = text), wish.focus()))),
        ),
        h("div", { class: "row" }, go, stop),
      ),
      status,
      ideaList,
      discard,
    );
  }

  const setThinking = (thinking) => {
    go.disabled = thinking;
    stop.hidden = !thinking;
  };

  function stopThinking() {
    run++;
    client.stop();
    ready = false;
    setThinking(false);
    status.textContent = "Stopped.";
  }

  function clearIdeas() {
    ideas.forEach((idea) => idea.image?.release());
    ideas = [];
    ideaList.replaceChildren();
    discard.hidden = true;
  }

  async function think() {
    const text = wish.value.trim();
    if (!text) {
      status.textContent = "Write a wish first.";
      return wish.focus();
    }
    const mine = ++run;
    clearIdeas();
    setThinking(true);
    try {
      if (!ready) {
        status.textContent = "Starting the model again";
        await client.load(MODEL, gpu.dtype, () => {});
        ready = true;
      }
      for (let attempt = 0; attempt < MAX_ATTEMPTS && ideas.length < IDEAS; attempt++) {
        if (mine !== run) return;
        status.textContent = `Working on design ${ideas.length + 1} of ${IDEAS}`;
        const { content, design } = store.get();
        const avoid = ideas.map((idea) => idea.design.templateId); // Three designs, three templates.
        const allowed = choices(avoid);
        const answer = await client.generate(buildMessages({ wish: text, avoid }), answerPieces(allowed));
        if (mine !== run) return;
        const { patch } = parsePatch(answer, allowed);
        if (!patch) continue;
        const idea = applyPatch(design, patch);
        await addIdea(idea, content, design, mine);
      }
      status.textContent =
        ideas.length === IDEAS
          ? ""
          : ideas.length
            ? `The model gave ${ideas.length} usable designs this time.`
            : "The model gave no usable design. Try other words.";
    } catch (error) {
      if (mine === run) status.textContent = `The agent stopped. ${error.message}`;
    } finally {
      if (mine === run) setThinking(false);
    }
  }

  // Lay out the real CV with the suggested design, to show it and to count pages.
  async function addIdea(idea, content, current, mine) {
    await fonts.ensure([idea.design.headingFont, idea.design.bodyFont, current.headingFont, current.bodyFont]);
    const before = await engine.render({ version: 1, content, design: current });
    const { svgs, pageCount } = await engine.render({ version: 1, content, design: idea.design });
    const number = ideas.length + 1;
    const image = await pageImage(svgs[0], `Design ${number}, first page`);
    if (mine !== run) return image.release();
    ideas.push({ ...idea, image });
    const name = TEMPLATES.find((t) => t.id === idea.design.templateId).name;
    const { headingFont, bodyFont, accentColor } = idea.design;
    ideaList.append(
      h(
        "article",
        { class: "idea", "aria-label": `Design ${number}` },
        image,
        h(
          "div",
          {},
          h("h3", {}, name),
          h(
            "ul",
            {},
            h("li", {}, headingFont === bodyFont ? headingFont : `${headingFont} and ${bodyFont}`),
            h("li", {}, `Accent ${accentColor}`),
            idea.notes.map((note) => h("li", {}, note)),
          ),
          h(
            "p",
            { class: pageCount > before.pageCount ? "over" : "note" },
            pageCount > before.pageCount
              ? `Goes from ${before.pageCount} to ${pageCount} pages`
              : `${pageCount} page${pageCount > 1 ? "s" : ""}`,
          ),
          button("Use this design", () => {
            store.replace({ ...store.get(), design: { ...idea.design, paper: store.get().design.paper } });
            toast("Design changed.", { action: "Undo", onaction: store.undo });
          }),
        ),
      ),
    );
    discard.hidden = false;
  }

  async function boot() {
    gpu = await checkGpu();
    if (!gpu.ok) return drawUnsupported();
    drawOffer(await isDownloaded(MODEL));
  }
  boot();

  return {
    // Used by "Delete everything".
    shutDown() {
      run++;
      client.stop();
      ready = false;
      clearIdeas();
      setThinking(false);
      wish.value = "";
      if (gpu?.ok) drawOffer(false);
    },
  };
}
