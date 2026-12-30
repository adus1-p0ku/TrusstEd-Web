// Keeps TrusstEd on the phone or computer, so it opens without internet after the first visit.
const PAGE = "trussted-page", PYTHON = "trussted-python-314.0.8";
const FILES = ["./", "manifest.json", "icon-192.png", "icon-512.png"];
const FROM = "https://cdn.jsdelivr.net/npm/pyodide@314.0.8/";
const PARTS = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(PAGE).then(c => c.addAll(FILES)));
});
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("trussted-") && name !== PAGE && name !== PYTHON) await caches.delete(name);
  await self.clients.claim();
})()));

// the page asks for this once it has opened
self.addEventListener("message", e => {
  if (e.data !== "keep python") return;
  e.waitUntil((async () => {
    const box = await caches.open(PYTHON);
    for (const f of PARTS) if (!await box.match(FROM + f)) await box.add(FROM + f).catch(() => 0);
  })());
});

self.addEventListener("fetch", e => {
  const url = e.request.url;
  if (e.request.method !== "GET") return;
  if (url.startsWith(FROM)) {       // these never change, so use the kept copy first
    e.respondWith(caches.match(url).then(kept => kept || fetch(e.request)));
  } else if (url.startsWith(self.registration.scope)) {     // the page itself: newest first, kept copy when offline
    e.respondWith(fetch(e.request).then(got => {
      if (got.ok) { const copy = got.clone(); caches.open(PAGE).then(c => c.put(e.request, copy)); }
      return got;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(kept => kept || caches.match("./"))));
  }
});
