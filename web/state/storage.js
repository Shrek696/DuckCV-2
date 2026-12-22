// Everything DuckCV saves on the device: the current CV and extra fonts in IndexedDB, and the
// optional AI model in Cache Storage. Nothing here talks to a server.

const DB_NAME = "duckcv-local";
export const MODEL_CACHE = "duckcv-model";

let opening = null;

function open() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("draft");
      request.result.createObjectStore("fonts", { keyPath: "id" });
    };
    request.onsuccess = () => {
      const db = request.result;
      // Another tab is deleting everything: let go of the database.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      opening = null;
      reject(request.error);
    };
  });
  return opening;
}

async function run(storeName, mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = action(transaction.objectStore(storeName));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = transaction.onabort = () => reject(transaction.error);
  });
}

export const loadDraft = () => run("draft", "readonly", (s) => s.get("current"));
export const saveDraft = (doc) => run("draft", "readwrite", (s) => s.put(doc, "current"));
export const loadFonts = () => run("fonts", "readonly", (s) => s.getAll());
export const saveFont = (font) => run("fonts", "readwrite", (s) => s.put(font));
export const removeFont = (id) => run("fonts", "readwrite", (s) => s.delete(id));

export async function deleteEverything() {
  if (opening) (await opening.catch(() => null))?.close();
  opening = null;
  await new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Close other DuckCV tabs and try again."));
  });
  // Only our own cache: other sites on the same address keep theirs.
  if ("caches" in self) await caches.delete(MODEL_CACHE);
}
