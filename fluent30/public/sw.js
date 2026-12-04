// Fluent30 service worker: offline app shell + runtime caching of pages, static assets and books.
// User data (cards, reviews, progress, downloaded books) lives in IndexedDB and is always available offline.
// API responses (/api/*) are never cached here: AI answers are cached per device in IndexedDB instead.
const VERSION = "fluent30-v3";
const PAGES = VERSION + "-pages";
const STATIC = VERSION + "-static"; // immutable build assets, icons, bundled books
const SHELL = [
  "/", "/cours", "/cours/fiches", "/review", "/learn", "/cards", "/library", "/practice", "/games", "/verbs", "/grammar",
  "/basics", "/world", "/profile", "/stats", "/settings", "/listen", "/offline.html", "/icon.svg", "/icon-192.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  const keep = new Set([PAGES, STATIC, SHARE_CACHE]);
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// The settings page can ask for a list of pages to be stored for offline use.
self.addEventListener("message", (e) => {
  const data = e.data || {};
  if (data.type !== "warm" || !Array.isArray(data.urls)) return;
  e.waitUntil(
    caches.open(PAGES).then(async (c) => {
      let ok = 0;
      for (const u of data.urls) {
        try {
          const res = await fetch(u, { credentials: "same-origin" });
          if (res.ok) { await c.put(u, res); ok++; }
        } catch { /* offline or failed: skip */ }
      }
      if (e.source) e.source.postMessage({ type: "warmed", ok, total: data.urls.length });
    }),
  );
});

// Share target (manifest.share_target, POST multipart to /share): keep the shared file/text in a
// private cache for the Real Life English page, which reads and deletes it immediately.
const SHARE_CACHE = "fluent30-share";
async function handleShare(req) {
  try {
    const form = await req.formData();
    const file = form.get("image");
    const text = [form.get("title"), form.get("text"), form.get("url")].filter((v) => typeof v === "string" && v.trim()).join("\n");
    const c = await caches.open(SHARE_CACHE);
    if (file && typeof file !== "string" && file.size) {
      await c.put("/__shared/file", new Response(file, { headers: { "Content-Type": file.type || "image/jpeg" } }));
      if (text) await c.put("/__shared/text", new Response(text));
      return Response.redirect("/practice/real-life?sharedFile=1", 303);
    }
    if (text) {
      await c.put("/__shared/text", new Response(text));
      return Response.redirect("/practice/real-life?shared=1", 303);
    }
  } catch {
    /* fall through to the import page */
  }
  return Response.redirect("/practice/real-life", 303);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method === "POST" && new URL(req.url).pathname === "/share") {
    e.respondWith(handleShare(req));
    return;
  }
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // never cache API responses here

  // Immutable assets, icons and bundled books (/books/*.txt.gz, *.lemmas.json): cache first.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/books/") || url.pathname.startsWith("/tesseract/") || /\.(png|svg|webp|ico|woff2?|mjs|gz)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(req, copy)); }
            return res;
          }),
      ),
    );
    return;
  }

  // Pages & RSC payloads: network first (fresh content), fall back to cache, then the offline page.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(async () =>
        (await caches.match(req)) ||
        (await caches.match(url.pathname, { ignoreSearch: true })) ||
        (req.mode === "navigate" ? caches.match("/offline.html") : Response.error()),
      ),
  );
});

// ---------- Daily reminders ----------
// 1) Web Push from the server (all browsers that support it, iPhone once the app is installed on the home screen).
// 2) Fallback without server (Android, installed app): periodic background sync checks today's activity in the
//    app's own database and shows the message the app prepared (stored in the "fluent30-reminder" cache).
const REMINDER_CACHE = "fluent30-reminder";
const FALLBACK_REMINDERS = [
  { title: "Knock knock 🚪", body: "Who's there? Ta leçon d'anglais. Elle attend sur le paillasson depuis ce matin." },
  { title: "Ton avatar s'ennuie", body: "Il fait les cent pas dans sa chambre. En anglais, on dit « he's bored ». Viens l'occuper 5 minutes ?" },
  { title: "Le thé est servi ☕", body: "Il refroidit pendant qu'on parle. Une petite session avant qu'il soit froid ?" },
];

function showReminder(msg) {
  return self.registration.showNotification(msg.title, {
    body: msg.body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: "fluent30-daily",
    renotify: false,
    data: { url: msg.url || "/" },
  });
}

self.addEventListener("push", (e) => {
  let msg = FALLBACK_REMINDERS[new Date().getDate() % FALLBACK_REMINDERS.length];
  try {
    if (e.data) msg = { ...msg, ...e.data.json() };
  } catch (_) {
    /* keep the fallback message */
  }
  e.waitUntil(showReminder(msg));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if ("focus" in c) { c.navigate(url).catch(() => {}); return c.focus(); }
      return self.clients.openWindow(url);
    }),
  );
});

function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function practisedToday() {
  return new Promise((resolve) => {
    const req = indexedDB.open("fluent30");
    req.onerror = () => resolve(true); // unknown → stay silent
    req.onsuccess = () => {
      try {
        const tx = req.result.transaction("activity", "readonly");
        const get = tx.objectStore("activity").get(todayKey());
        get.onsuccess = () => {
          const a = get.result;
          resolve(!!a && (a.reviews > 0 || a.newWords > 0 || a.games > 0 || a.xp > 0 || a.seconds > 120));
        };
        get.onerror = () => resolve(true);
      } catch (_) {
        resolve(true);
      }
    };
  });
}

async function localReminderCheck() {
  const cache = await caches.open(REMINDER_CACHE);
  const stateRes = await cache.match("/__reminder/state");
  const state = stateRes ? await stateRes.json() : {};
  if (!state.enabled) return;
  const today = todayKey();
  if (state.lastShown === today || new Date().getHours() < 17) return;
  if (await practisedToday()) return;
  const msgRes = await cache.match("/__reminder/message");
  const msg = msgRes ? await msgRes.json() : FALLBACK_REMINDERS[new Date().getDate() % FALLBACK_REMINDERS.length];
  await showReminder(msg);
  await cache.put("/__reminder/state", new Response(JSON.stringify({ ...state, lastShown: today })));
}

self.addEventListener("periodicsync", (e) => {
  if (e.tag === "fluent30-reminder") e.waitUntil(localReminderCheck());
});
