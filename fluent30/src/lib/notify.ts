"use client";
// Daily reminder on the device: permission, subscription to server push (when configured) and/or the local
// fallback (periodic background sync, Android installed app), "practised today" reports, personalised message.
import { getDb, getSettings, saveSettings, todayKey } from "./db";
import { computeStreak } from "./track";
import { daySeed, pickReminder, type ReminderContext } from "./reminders";
import { splitAlternatives } from "./text";

export type ReminderSupport =
  | { ok: true; push: boolean; local: boolean }
  | { ok: false; reason: "unsupported" | "ios-install" | "denied" };

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

interface PushConfig {
  enabled: boolean;
  publicKey?: string;
  reason?: string;
}
let configCache: PushConfig | null = null;
export async function pushConfig(): Promise<PushConfig> {
  if (configCache) return configCache;
  try {
    const r = await fetch("/api/push/config", { cache: "no-store" });
    configCache = (await r.json()) as PushConfig;
  } catch {
    configCache = { enabled: false, reason: "offline" };
  }
  return configCache;
}

/** What this device can do. */
export async function reminderSupport(): Promise<ReminderSupport> {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
    return { ok: false, reason: isIOS() && !standalone() ? "ios-install" : "unsupported" };
  }
  if (isIOS() && !standalone()) return { ok: false, reason: "ios-install" };
  if (Notification.permission === "denied") return { ok: false, reason: "denied" };
  const cfg = await pushConfig();
  const reg = await navigator.serviceWorker.ready;
  const push = cfg.enabled && "pushManager" in reg;
  const local = "periodicSync" in reg;
  return { ok: true, push, local };
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function practisedToday(): Promise<boolean> {
  const a = await getDb().activity.get(todayKey());
  return !!a && (a.reviews > 0 || a.newWords > 0 || a.games > 0 || a.xp > 0 || a.seconds > 120);
}

/** Personalised message for this evening (streak, a word to review, destination, first name). */
export async function reminderContext(): Promise<ReminderContext> {
  const db = getDb();
  const [s, days, due] = await Promise.all([getSettings(), db.activity.toArray(), db.srs.where("due").belowOrEqual(Date.now() + 12 * 3600_000).limit(30).toArray()]);
  const ctx: ReminderContext = {};
  const streak = computeStreak(days);
  if (streak >= 2) ctx.streak = streak;
  if (s.displayName) ctx.name = s.displayName.split(" ")[0];
  if (due.length) {
    const card = await db.cards.get(due[Math.floor(Math.random() * due.length)].cardId);
    if (card && card.term.length <= 24) {
      ctx.word = card.term;
      ctx.wordFr = splitAlternatives(card.fr)[0] ?? card.fr;
    }
  }
  if (s.homeDestination) {
    const { getCatalog } = await import("./atlas/catalog");
    const { LEGACY_DEST } = await import("./atlas/legacy");
    const name = getCatalog(LEGACY_DEST[s.homeDestination] ?? s.homeDestination)?.nameFr;
    if (name) ctx.dest = name;
  }
  return ctx;
}

/** Stores tonight's message and the on/off state where the service worker can read them (local fallback). */
export async function prepareLocalReminder(enabled?: boolean) {
  if (typeof caches === "undefined") return;
  const s = await getSettings();
  const on = enabled ?? !!s.reminders?.enabled;
  const cache = await caches.open("fluent30-reminder");
  const prev = await cache.match("/__reminder/state").then((r) => (r ? r.json() : {})).catch(() => ({}));
  await cache.put("/__reminder/state", new Response(JSON.stringify({ ...prev, enabled: on })));
  if (on) await cache.put("/__reminder/message", new Response(JSON.stringify(pickReminder(await reminderContext(), daySeed()))));
}

export async function enableReminders(): Promise<{ ok: boolean; mode?: "push" | "local"; message: string }> {
  const sup = await reminderSupport();
  if (!sup.ok) {
    const m = {
      unsupported: "Ce navigateur ne permet pas les notifications.",
      "ios-install": "Sur iPhone, ajoute d'abord Fluent30 à l'écran d'accueil (bouton Partager → « Sur l'écran d'accueil »), puis active les rappels depuis l'appli installée.",
      denied: "Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur, puis réessaie.",
    }[sup.reason];
    return { ok: false, message: m };
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return { ok: false, message: "Sans ton autorisation, pas de rappel. Tu peux changer d'avis quand tu veux." };
  const reg = await navigator.serviceWorker.ready;
  let mode: "push" | "local" | undefined;
  if (sup.push) {
    try {
      const cfg = await pushConfig();
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(cfg.publicKey!) }));
      const r = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, activeDay: (await practisedToday()) ? todayKey() : undefined }),
      });
      if (r.ok) mode = "push";
    } catch {
      /* fall back to local */
    }
  }
  if (sup.local) {
    try {
      await (reg as unknown as { periodicSync: { register: (t: string, o: object) => Promise<void> } }).periodicSync.register("fluent30-reminder", { minInterval: 6 * 3600_000 });
      mode ??= "local";
    } catch {
      /* not allowed (app not installed) */
    }
  }
  if (!mode) {
    await saveSettings({ reminders: { enabled: false } });
    return { ok: false, message: "Les rappels ne sont pas encore disponibles sur cet appareil : ils seront activés dès que le serveur de notifications sera configuré." };
  }
  await saveSettings({ reminders: { enabled: true, mode, decidedAt: Date.now() } });
  await prepareLocalReminder(true);
  return { ok: true, mode, message: mode === "push" ? "C'est noté ! Un petit message drôle t'attendra en fin de journée si tu n'as pas pratiqué." : "C'est noté ! Ce téléphone te fera signe en fin de journée si tu n'as pas pratiqué." };
}

export async function disableReminders() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager?.getSubscription();
    if (sub) {
      await fetch("/api/push/unsubscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
      await sub.unsubscribe().catch(() => {});
    }
    await (reg as unknown as { periodicSync?: { unregister: (t: string) => Promise<void> } }).periodicSync?.unregister("fluent30-reminder").catch(() => {});
  } finally {
    await saveSettings({ reminders: { enabled: false, decidedAt: Date.now() } });
    await prepareLocalReminder(false);
  }
}

/** Shows a reminder now (to see what it looks like); via the server when push is active, to test the whole chain. */
export async function testReminder(): Promise<string> {
  const reg = await navigator.serviceWorker.ready;
  const s = await getSettings();
  if (s.reminders?.mode === "push") {
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      const r = await fetch("/api/push/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON() }) });
      if (r.ok) return "Envoyée par le serveur : elle arrive dans quelques secondes.";
    }
  }
  const msg = pickReminder(await reminderContext(), daySeed() + Math.floor(Math.random() * 40));
  await reg.showNotification(msg.title, { body: msg.body, icon: "/icon-192.png", badge: "/icon-192.png", tag: "fluent30-daily", data: { url: "/" } });
  return "Voilà à quoi ressemble un rappel.";
}

/** Called after any practice: tells the server "practised today" (once a day) so no reminder is sent tonight. */
export async function reportActiveToday() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const day = todayKey();
  if (localStorage.getItem("fluent30-active-reported") === day) return;
  const s = await getSettings();
  if (!s.reminders?.enabled || !(await practisedToday())) return;
  localStorage.setItem("fluent30-active-reported", day);
  if (s.reminders.mode === "push") {
    const sub = await (await navigator.serviceWorker.ready).pushManager?.getSubscription();
    if (sub) await fetch("/api/push/active", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, day }) }).catch(() => localStorage.removeItem("fluent30-active-reported"));
  }
}
