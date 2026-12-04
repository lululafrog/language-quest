import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/guard";
import { pushStatus, runDailyReminders } from "@/lib/server/push";
import { requireAdmin } from "@/lib/server/admin";

// Daily job (vercel.json → crons). Vercel calls it with "Authorization: Bearer $CRON_SECRET";
// an admin can also trigger it by hand (header x-admin-token).
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const fromCron = !!secret && req.headers.get("authorization") === `Bearer ${secret}`;
  if (!fromCron) {
    const denied = await requireAdmin(req);
    if (denied) return denied;
  }
  if (!pushStatus().enabled) return jsonError(503, "not_configured", "Rappels non configurés (clés de notification ou sauvegarde manquantes).");
  const r = await runDailyReminders();
  return NextResponse.json(r);
}
