import { NextResponse } from "next/server";
import { guard, jsonError } from "@/lib/server/guard";
import { pushStatus, saveSubscription } from "@/lib/server/push";

type Body = { subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; tz?: string; activeDay?: string };

export async function POST(req: Request) {
  const g = await guard(req);
  if (!g.ok) return g.response;
  if (!pushStatus().enabled) return jsonError(503, "not_configured", "Les rappels ne sont pas encore activés sur le serveur.");
  const b = (await req.json().catch(() => ({}))) as Body;
  const s = b.subscription;
  if (!s?.endpoint || !/^https:\/\//.test(s.endpoint) || !s.keys?.p256dh || !s.keys?.auth || s.endpoint.length > 1000) return jsonError(400, "bad_input", "Abonnement invalide.");
  const tz = typeof b.tz === "string" && b.tz.length < 60 ? b.tz : "Europe/Paris";
  const day = typeof b.activeDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.activeDay) ? b.activeDay : undefined;
  try {
    await saveSubscription({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, tz, day);
  } catch {
    return jsonError(503, "storage", "Impossible d'enregistrer les rappels pour le moment.");
  }
  return NextResponse.json({ ok: true });
}
