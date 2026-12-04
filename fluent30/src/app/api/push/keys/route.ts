import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/admin";
import { generateKeys } from "@/lib/server/push";

// Admin only: generates a VAPID key pair (and a cron secret) to paste into Vercel. Nothing is stored here.
export async function POST(req: Request) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  const k = generateKeys();
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const cron = Buffer.from(bytes).toString("base64url");
  return NextResponse.json({ VAPID_PUBLIC_KEY: k.publicKey, VAPID_PRIVATE_KEY: k.privateKey, CRON_SECRET: cron }, { headers: { "cache-control": "no-store" } });
}
