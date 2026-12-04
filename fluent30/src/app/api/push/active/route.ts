import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/guard";
import { markActive, pushStatus } from "@/lib/server/push";

// The device tells the server "practised today" (nothing else) so no reminder is sent this evening.
export async function POST(req: Request) {
  if (!pushStatus().enabled) return NextResponse.json({ ok: true });
  const b = (await req.json().catch(() => ({}))) as { endpoint?: string; day?: string };
  if (!b.endpoint || typeof b.endpoint !== "string" || !b.day || !/^\d{4}-\d{2}-\d{2}$/.test(b.day)) return jsonError(400, "bad_input", "Requête invalide.");
  await markActive(b.endpoint, b.day).catch(() => {});
  return NextResponse.json({ ok: true });
}
