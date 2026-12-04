"use client";
// Asked once on the home page (after a first practice day): would you like a funny reminder in the evening?
import { useState } from "react";
import { Button, toast } from "@/components/ui";
import { saveSettings } from "@/lib/db";
import { enableReminders } from "@/lib/notify";
import { ReminderPreview } from "./ReminderPanel";

export function ReminderInvite() {
  const [busy, setBusy] = useState(false);
  return (
    <div className="mt-5 rounded-3xl border border-line bg-surface p-4 card-shadow">
      <p className="font-semibold">Un petit rappel (drôle) le soir ?</p>
      <p className="mt-0.5 text-sm text-muted">Seulement les jours où tu n&apos;as rien fait. Promis, on reste gentils.</p>
      <ReminderPreview className="mt-3" />
      <div className="mt-3 flex gap-2">
        <Button
          className="flex-1"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await enableReminders();
              toast(r.message, r.ok ? "ok" : "err");
              if (!r.ok) await saveSettings({ reminders: { enabled: false, decidedAt: Date.now() } });
            } finally {
              setBusy(false);
            }
          }}
        >
          Oui, fais-moi rire
        </Button>
        <Button variant="secondary" className="flex-1" onClick={() => saveSettings({ reminders: { enabled: false, decidedAt: Date.now() } })}>
          Non merci
        </Button>
      </div>
    </div>
  );
}
