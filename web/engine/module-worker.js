// Start a module worker that follows this page's Content Security Policy.
// A worker loaded straight from a URL would use the policy of its own HTTP response, and
// GitHub Pages sends none. A worker started from a blob inherits the policy of the page.
export function moduleWorker(url) {
  const source = `import ${JSON.stringify(new URL(url, document.baseURI).href)};`;
  const blobUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  const worker = new Worker(blobUrl, { type: "module" });
  const release = () => URL.revokeObjectURL(blobUrl);
  worker.addEventListener("message", release, { once: true });
  worker.addEventListener("error", release, { once: true });
  return worker;
}
