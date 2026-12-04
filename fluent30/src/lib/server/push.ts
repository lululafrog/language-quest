import "server-only";
// Daily reminders by Web Push. Stored per device (Supabase, service role only): the push endpoint and keys, the
// device time zone, the last day the learner practised and the last day a reminder was sent. No name, no account,
// no learning data: the server only knows "practised today: yes / no".
// Env: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (generated from /admin), VAPID_SUBJECT (optional, mailto:),
//      CRON_SECRET (Vercel sends it to the daily cron), NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { config } from "./config";
import { daySeed, localDay, needsReminder, pickReminder, type Reminder } from "../reminders";

export interface PushRow {
  endpoint: string;
  subscription: webpush.PushSubscription;
  tz: string;
  last_active: string | null;
  last_sent: string | null;
}

export function pushStatus(): { enabled: boolean; publicKey?: string; reason?: "no_keys" | "no_storage" } {
  const pub = process.env.VAPID_PUBLIC_KEY;
  if (!pub || !process.env.VAPID_PRIVATE_KEY) return { enabled: false, reason: "no_keys" };
  if (!config.supabaseUrl || !config.supabaseServiceKey) return { enabled: false, reason: "no_storage", publicKey: pub };
  return { enabled: true, publicKey: pub };
}

let sb: SupabaseClient | null = null;
function db(): SupabaseClient {
  sb ??= createClient(config.supabaseUrl!, config.supabaseServiceKey!, { auth: { persistSession: false } });
  return sb;
}

let vapidSet = false;
function vapid() {
  if (vapidSet) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:reminders@fluent30.app", process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  vapidSet = true;
}

export async function saveSubscription(sub: webpush.PushSubscription, tz: string, activeDay?: string) {
  const { error } = await db().from("push_subscriptions").upsert({ endpoint: sub.endpoint, subscription: sub, tz, ...(activeDay ? { last_active: activeDay } : {}), updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export async function deleteSubscription(endpoint: string) {
  await db().from("push_subscriptions").delete().eq("endpoint", endpoint);
}

export async function markActive(endpoint: string, day: string) {
  await db().from("push_subscriptions").update({ last_active: day, updated_at: new Date().toISOString() }).eq("endpoint", endpoint);
}

export async function sendTo(sub: webpush.PushSubscription, msg: Reminder): Promise<"ok" | "gone" | "error"> {
  vapid();
  try {
    await webpush.sendNotification(sub, JSON.stringify(msg), { TTL: 6 * 3600, urgency: "normal", topic: "daily" });
    return "ok";
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    return code === 404 || code === 410 ? "gone" : "error";
  }
}

/** Daily job: one funny reminder to each device that hasn't practised today. */
export async function runDailyReminders(now = new Date()): Promise<{ checked: number; sent: number; removed: number; errors: number }> {
  const out = { checked: 0, sent: 0, removed: 0, errors: 0 };
  for (let from = 0; ; from += 500) {
    const { data, error } = await db().from("push_subscriptions").select("endpoint, subscription, tz, last_active, last_sent").range(from, from + 499);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as PushRow[];
    for (const row of rows) {
      out.checked++;
      if (!needsReminder(row, now)) continue;
      // generic messages only on the server (no personal data here)
      const msg = pickReminder({}, daySeed(now) + (row.endpoint.length % 7));
      const r = await sendTo(row.subscription, msg);
      if (r === "ok") {
        out.sent++;
        await db().from("push_subscriptions").update({ last_sent: localDay(row.tz, now).day }).eq("endpoint", row.endpoint);
      } else if (r === "gone") {
        out.removed++;
        await deleteSubscription(row.endpoint);
      } else out.errors++;
    }
    if (rows.length < 500) break;
  }
  return out;
}

export function generateKeys() {
  return webpush.generateVAPIDKeys();
}
