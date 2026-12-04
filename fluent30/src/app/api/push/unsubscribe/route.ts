import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/guard";
import { deleteSubscription, pushStatus } from "@/lib/server/push";

export async function POST(req: Request) {
  if (!pushStatus().enabled) return NextResponse.json({ ok: true });
  const b = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (!b.endpoint || typeof b.endpoint !== "string") return jsonError(400, "bad_input", "Abonnement invalide.");
  await deleteSubscription(b.endpoint).catch(() => {});
  return NextResponse.json({ ok: true });
}
