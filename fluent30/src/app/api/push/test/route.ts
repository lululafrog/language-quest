import { NextResponse } from "next/server";
import { guard, jsonError } from "@/lib/server/guard";
import { pushStatus, sendTo } from "@/lib/server/push";
import { daySeed, pickReminder } from "@/lib/reminders";

// Sends one reminder right now to this device (button "Tester" in the settings).
export async function POST(req: Request) {
  const g = await guard(req);
  if (!g.ok) return g.response;
  if (!pushStatus().enabled) return jsonError(503, "not_configured", "Les rappels ne sont pas encore activés sur le serveur.");
  const b = (await req.json().catch(() => ({}))) as { subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } };
  const s = b.subscription;
  if (!s?.endpoint || !s.keys?.p256dh || !s.keys?.auth) return jsonError(400, "bad_input", "Abonnement invalide.");
  const r = await sendTo({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, pickReminder({}, daySeed() + Math.floor(Math.random() * 30)));
  if (r !== "ok") return jsonError(502, "push_failed", "La notification n'a pas pu être envoyée. Réessaie dans un instant.");
  return NextResponse.json({ ok: true });
}
