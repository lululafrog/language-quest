import { NextResponse } from "next/server";
import { pushStatus } from "@/lib/server/push";

// Public: is server push available, and the VAPID public key the browser needs to subscribe.
export function GET() {
  return NextResponse.json(pushStatus(), { headers: { "cache-control": "no-store" } });
}
