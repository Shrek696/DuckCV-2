// Runs the Typst layout engine away from the page, so typing never stalls.
import init, { DuckCvEngine } from "../vendor/duckcv.js";

const wasmUrl = new URL("../vendor/duckcv_bg.wasm", import.meta.url);
let engine = null;

// Count bytes as they arrive so the page can show progress on slow connections.
async function loadEngine() {
  const response = await fetch(wasmUrl);
  if (!response.ok) throw new Error(`The layout engine could not be loaded (${response.status}).`);
  let loaded = 0;
  const counted = response.body.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        loaded += chunk.byteLength;
        postMessage({ progress: loaded });
        controller.enqueue(chunk);
      },
    }),
  );
  await init({ module_or_path: new Response(counted, { headers: { "Content-Type": "application/wasm" } }) });
  engine = new DuckCvEngine();
  postMessage({ loaded: true });
}
const ready = loadEngine();
ready.catch(() => {}); // Reported by the first call.

const operations = {
  start: () => null,
  registerFont: (slot, family, bytes) => JSON.parse(engine.register_font(slot, family, new Uint8Array(bytes))),
  removeFont: (slot) => engine.remove_font(slot),
  render: (json) => JSON.parse(engine.render_preview(json)),
  exportPdf: (json) => engine.export_pdf(json),
  processPhoto: (bytes) => engine.process_photo(new Uint8Array(bytes)),
  sanitize: (json) => JSON.parse(engine.sanitize_document(json)),
};

self.onmessage = async ({ data: { id, name, args } }) => {
  try {
    await ready;
    postMessage({ id, value: operations[name](...args) });
  } catch (error) {
    // A WebAssembly trap leaves the engine in an unknown state. The page starts a new worker.
    const fatal = !engine || error instanceof WebAssembly.RuntimeError;
    postMessage({ id, error: typeof error === "string" ? error : error.message, fatal });
  }
};
