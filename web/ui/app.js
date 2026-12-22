// Connects the start page, the editor, the layout engine and local storage.
import { SECTION_KINDS, emptyContent, newId, newSection } from "../data/sections.js";
import { exampleContent } from "../data/example.js";
import { startingDesign, switchTemplate } from "../data/templates.js";
import { createEngine } from "../engine/client.js";
import { createFonts } from "../engine/fonts.js";
import { deleteEverything, loadDraft, saveDraft } from "../state/storage.js";
import { createStore } from "../state/store.js";
import { createAgentPanel } from "../agent/panel.js";
import { createContentPanel } from "./content-panel.js";
import { createDesignPanel } from "./design-panel.js";
import { askToDelete, showPrivacy } from "./dialogs.js";
import { pickFile, saveFile, toast } from "./dom.js";
import { createFontPicker } from "./font-picker.js";
import { createPreview } from "./preview.js";
import { createStart } from "./start.js";

const FILE_VERSION = 1;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const SAVE_DELAY_MS = 300;
const RENDER_DELAY_MS = 120;

const $ = (id) => document.getElementById(id);
const tabs = "BroadcastChannel" in self ? new BroadcastChannel("duckcv-2") : null;

const store = createStore({ content: emptyContent(), design: startingDesign() });
const preview = createPreview($("preview"));
let fonts = null;
let draftExists = false;

const engine = createEngine({
  onProgress: (bytes) => preview.setStatus(`Loading the layout engine, ${Math.round(bytes / 1e6)} MB`),
  onRestart: () => fonts?.forgetLoaded(),
});

// ---- Layout: one run at a time, always with the newest text ----

let renderTimer = 0;
let rendering = false;
let renderAgain = false;

function scheduleRender(delay = RENDER_DELAY_MS) {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, delay);
}

async function render() {
  if (rendering) return (renderAgain = true);
  rendering = true;
  preview.setBusy(true);
  try {
    const doc = store.get();
    await fonts.ensure([doc.design.headingFont, doc.design.bodyFont]);
    await preview.show(await engine.render({ version: FILE_VERSION, ...doc }));
  } catch (error) {
    preview.setStatus(error.message);
  } finally {
    rendering = false;
    preview.setBusy(false);
    if (renderAgain) {
      renderAgain = false;
      scheduleRender(0);
    }
  }
}

// ---- Saving on this device ----

let saveTimer = 0;
let saveFailed = false;

async function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  try {
    await saveDraft({ version: FILE_VERSION, ...store.get() });
    draftExists = true;
    saveFailed = false;
  } catch {
    if (!saveFailed) toast("This browser could not save your CV. Use Save file to keep a copy.", { warn: true });
    saveFailed = true;
  }
}
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, SAVE_DELAY_MS);
}
document.addEventListener("visibilitychange", () => document.hidden && saveTimer && saveNow());

// ---- Files ----

const fileName = (extension) => {
  const name = store
    .get()
    .content.contact.fullName.normalize("NFC")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${name ? `${name}-CV` : "CV"}.${extension}`;
};

async function downloadPdf() {
  const main = $("download");
  main.disabled = true;
  try {
    const { design } = store.get();
    const missing = await fonts.ensure([design.headingFont, design.bodyFont]);
    const pdf = await engine.exportPdf({ version: FILE_VERSION, ...store.get() });
    saveFile(pdf, fileName("pdf"), "application/pdf");
    if (missing.length)
      toast(`The PDF uses Inter, because ${missing.join(" and ")} is not on this device.`, { warn: true });
    else toast("PDF downloaded.");
  } catch (error) {
    toast(`The PDF was not made. ${error.message}`, { warn: true });
  } finally {
    main.disabled = false;
  }
}

function saveCvFile() {
  saveFile(
    JSON.stringify({ version: FILE_VERSION, ...store.get() }, null, 2),
    fileName("duckcv.json"),
    "application/json",
  );
  toast("CV file downloaded. Open it here to continue on another device.");
}

// The editor needs exactly one contact section and unique ids. A file from elsewhere may have neither.
function repairContent(content) {
  let contact = null;
  const sections = [];
  for (const section of content.sections) {
    if (section.kind === "contact") {
      if (contact) continue;
      contact = section;
    }
    sections.push({
      ...section,
      id: newId("sec"),
      items: section.items.map((item) => ({ ...item, id: newId("item") })),
    });
  }
  if (!contact) sections.unshift(newSection("contact"));
  return { ...content, sections: sections.filter((s) => s.kind in SECTION_KINDS) };
}

// Files are untrusted. The Rust schema keeps known fields only, with limits on every value.
async function readDocument(text) {
  const { document: doc, warnings } = await engine.call("sanitize", text);
  return { state: { content: repairContent(doc.content), design: doc.design }, warnings };
}

async function openCvFile() {
  const file = await pickFile(".json,application/json");
  if (!file) return;
  try {
    if (file.size > MAX_FILE_BYTES) throw new Error("It is larger than 8 MB.");
    const text = await file.text();
    const raw = JSON.parse(text);
    const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
    if (!isObject(raw) || !isObject(raw.content) || !isObject(raw.design)) throw new Error("It is not a DuckCV file.");
    const { state, warnings } = await readDocument(text);
    store.replace(state);
    showView("editor");
    if (warnings.length) toast(`Opened ${file.name}. Some values were not allowed and were changed.`, { warn: true });
    else toast(`Opened ${file.name}.`, { action: "Undo", onaction: store.undo });
  } catch (error) {
    const reason = error instanceof SyntaxError ? "It is damaged or not a DuckCV file." : error.message;
    toast(`${file.name} was not opened. ${reason} Your current CV is unchanged.`, { warn: true });
  }
}

async function wipe() {
  clearTimeout(saveTimer);
  clearTimeout(renderTimer);
  saveTimer = 0;
  agentPanel.shutDown();
  engine.stop("Everything was deleted.");
  try {
    tabs?.postMessage("deleted");
    await deleteEverything();
  } catch (error) {
    return toast(`Not everything was deleted. ${error.message}`, { warn: true });
  }
  fonts.forgetSaved();
  draftExists = false;
  preview.clear();
  resetting = true;
  store.reset({ content: emptyContent(), design: startingDesign() });
  resetting = false;
  showView("start");
  toast("Everything was deleted from this browser.");
}
if (tabs) {
  tabs.onmessage = () => {
    clearTimeout(saveTimer); // Do not write the CV back after another tab deleted it.
    saveTimer = 0;
    location.replace(location.pathname);
  };
}

// ---- Views ----

let resetting = false;

function showView(name) {
  const hash = name === "editor" ? "#editor" : "";
  if (location.hash !== hash) history.pushState(null, "", location.pathname + hash);
  const editing = name === "editor";
  $("start").hidden = editing;
  $("editor").hidden = !editing;
  $("editor-tools").hidden = !editing;
  document.body.classList.toggle("editing", editing);
  if (editing) scheduleRender(0);
  else start.draw();
  scrollTo(0, 0);
}

function pickTemplate(id, startWith) {
  const state = store.get();
  if (draftExists) store.replace({ ...state, design: switchTemplate(state.design, id) });
  else store.reset({ content: startWith === "empty" ? emptyContent() : exampleContent(), design: startingDesign(id) });
  showView("editor");
}

const start = createStart($("start"), {
  hasDraft: () => draftExists,
  onContinue: () => showView("editor"),
  onOpenFile: openCvFile,
  onPick: pickTemplate,
});

// Tabs in the right panel, and the three-way switch on small screens.
function connectTabs(root) {
  const items = [...root.querySelectorAll('[role="tab"]')];
  const select = (tab) => {
    for (const item of items) {
      const active = item === tab;
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
      $(item.getAttribute("aria-controls")).hidden = !active;
    }
  };
  for (const [i, item] of items.entries()) {
    item.onclick = () => select(item);
    item.onkeydown = (event) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!by) return;
      const next = items[(i + by + items.length) % items.length];
      select(next);
      next.focus();
    };
  }
}

function connectButtons() {
  $("undo").onclick = store.undo;
  $("redo").onclick = store.redo;
  $("open").onclick = openCvFile;
  $("save").onclick = saveCvFile;
  $("download").onclick = downloadPdf;
  $("privacy").onclick = showPrivacy;
  $("home").onclick = (event) => {
    event.preventDefault();
    showView("start");
  };
  for (const item of document.querySelectorAll("[data-pane]")) {
    item.onclick = () => {
      $("editor").dataset.show = item.dataset.pane;
      document
        .querySelectorAll("[data-pane]")
        .forEach((other) => other.setAttribute("aria-pressed", String(other === item)));
    };
  }
  addEventListener("popstate", () => showView(location.hash === "#editor" ? "editor" : "start"));
  addEventListener("keydown", (event) => {
    if (
      !(event.ctrlKey || event.metaKey) ||
      event.altKey ||
      $("editor").hidden ||
      document.querySelector("dialog[open]")
    )
      return;
    const key = event.key.toLowerCase();
    const action =
      key === "z"
        ? event.shiftKey
          ? store.redo
          : store.undo
        : key === "y"
          ? store.redo
          : key === "s"
            ? saveCvFile
            : null;
    if (!action) return;
    event.preventDefault();
    action();
  });
}

let contentPanel;
let designPanel;
let agentPanel;

async function boot() {
  connectButtons();
  connectTabs($("design-tabs"));
  fonts = await createFonts(engine);

  const saved = await loadDraft().catch(() => null);
  if (saved) {
    try {
      store.reset((await readDocument(JSON.stringify(saved))).state);
      draftExists = true;
    } catch {
      toast("The CV saved in this browser could not be read.", { warn: true });
    }
  }

  contentPanel = createContentPanel($("content"), { store, engine, onDeleteEverything: () => askToDelete(wipe) });
  designPanel = createDesignPanel($("design"), { store, fonts, openFontPicker: createFontPicker({ store, fonts }) });
  agentPanel = createAgentPanel($("agent"), { store, fonts, engine });
  contentPanel.draw();
  designPanel.draw();

  const updateHistory = () => {
    $("undo").disabled = !store.canUndo();
    $("redo").disabled = !store.canRedo();
  };
  updateHistory();
  store.subscribe(() => {
    updateHistory();
    if (resetting) return;
    scheduleRender();
    scheduleSave();
  });

  showView(location.hash === "#editor" && draftExists ? "editor" : "start");
  document.documentElement.dataset.ready = "true";
  engine.call("start").then(
    () => preview.setStatus(""),
    () => {},
  ); // Fetch the engine early.
}

boot().catch(() => toast("DuckCV could not start. Check your connection and reload the page.", { warn: true }));
