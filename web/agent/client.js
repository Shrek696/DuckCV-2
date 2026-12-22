// The page's side of the model worker.
import { moduleWorker } from "../engine/module-worker.js";
import { MODEL_CACHE } from "../state/storage.js";

// Written last, so a half-finished download is never mistaken for a complete one.
const readyMark = (model) => `./model-ready/${model.revision}`;

export async function isDownloaded(model) {
  if (!("caches" in self) || !(await caches.has(MODEL_CACHE))) return false;
  return Boolean(await (await caches.open(MODEL_CACHE)).match(readyMark(model)));
}

export function createModelClient() {
  let worker = null;
  let nextId = 1;
  let onProgress = () => {};
  const calls = new Map();

  function start() {
    worker = moduleWorker("./web/agent/worker.js");
    worker.onmessage = ({ data }) => {
      if (data.progress !== undefined) return onProgress(data.progress);
      const call = calls.get(data.id);
      calls.delete(data.id);
      if (data.error === undefined) call?.resolve(data.value);
      else call?.reject(new Error(data.error));
    };
    worker.onerror = (event) => {
      event.preventDefault();
      stop("The model could not start.");
    };
  }
  function call(name, ...args) {
    if (!worker) start();
    return new Promise((resolve, reject) => {
      calls.set(nextId, { resolve, reject });
      worker.postMessage({ id: nextId++, name, args });
    });
  }
  // Ending the worker also ends its downloads.
  function stop(reason = "Stopped") {
    worker?.terminate();
    worker = null;
    for (const { reject } of calls.values()) reject(new Error(reason));
    calls.clear();
  }

  return {
    stop,
    async load(model, dtype, progress) {
      onProgress = progress;
      await call("load", { repo: model.repo, revision: model.revision, dtype });
      if ("caches" in self) await (await caches.open(MODEL_CACHE)).put(readyMark(model), new Response("ok"));
    },
    generate: (messages, pieces) => call("generate", messages, pieces),
  };
}
