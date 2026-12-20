// Service Worker for DS Bridging Bootcamp — PWA offline support
const CACHE_NAME = "ds-bridging-v1";
const PRECACHE_URLS = [
  "/", "/index.html", "/manifest.json", "/rss-changelog.xml",
  "/assets/style.css", "/assets/app.js", "/assets/tools.js", "/assets/quiz-data.js",
  "/glossary.html", "/flashcards.html", "/interview.html", "/certificate.html", "/projects.html",
  "/assets/glossary.json",
  "/assets/icons/icon-192.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(PRECACHE_URLS)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => k !== CACHE_NAME && caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});