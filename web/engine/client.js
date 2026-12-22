// The page's side of the layout engine worker.
import { moduleWorker } from "./module-worker.js";

const TIME_LIMIT_MS = 45_000;

export function createEngine({ onProgress = () => {}, onRestart = () => {} } = {}) {
  let worker = null;
  let loaded = false;
  let nextId = 1;
  const calls = new Map();

  function start() {
    worker = moduleWorker("./web/engine/worker.js");
    worker.onmessage = ({ data }) => {
      if (data.progress) return onProgress(data.progress);
      if (data.loaded) {
        loaded = true;
        for (const call of calls.values()) call.timer = limit();
        return;
      }
      const call = calls.get(data.id);
      if (!call) return;
      calls.delete(data.id);
      clearTimeout(call.timer);
      if (data.error === undefined) return call.resolve(data.value);
      call.reject(new Error(data.error));
      if (data.fatal) stop("The layout engine stopped and was restarted.");
    };
    worker.onerror = (event) => {
      event.preventDefault();
      stop("The layout engine could not start. Check your connection and reload the page.");
    };
  }

  // The clock starts when the engine is loaded, so a slow connection is never cut off.
  const limit = () => setTimeout(() => stop("This CV took too long to lay out."), TIME_LIMIT_MS);

  // Ends the worker. The next call starts a fresh one.
  function stop(reason) {
    worker?.terminate();
    worker = null;
    loaded = false;
    for (const call of calls.values()) {
      clearTimeout(call.timer);
      call.reject(new Error(reason));
    }
    calls.clear();
    onRestart();
  }

  function call(name, ...args) {
    if (!worker) start();
    const id = nextId++;
    return new Promise((resolve, reject) => {
      calls.set(id, { resolve, reject, timer: loaded ? limit() : 0 });
      worker.postMessage({ id, name, args });
    });
  }

  return {
    call,
    stop,
    render: (doc) => call("render", JSON.stringify(doc)),
    exportPdf: (doc) => call("exportPdf", JSON.stringify(doc)),
  };
}
