"use client";
import { useEffect, useState } from "react";
import { Button, Panel, Toggle, toast } from "@/components/ui";
import { useSettings } from "@/hooks/useSettings";
import { disableReminders, enableReminders, reminderContext, reminderSupport, testReminder, type ReminderSupport } from "@/lib/notify";
import { daySeed, pickReminder, type Reminder } from "@/lib/reminders";

/** Example of tonight's message, shown in the app (also useful where notifications are not available). */
export function ReminderPreview({ className }: { className?: string }) {
  const [msg, setMsg] = useState<Reminder | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    reminderContext().then((ctx) => setMsg(pickReminder(ctx, daySeed() + n)));
  }, [n]);
  if (!msg) return null;
  return (
    <div className={className}>
      <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface-2 p-3 shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" alt="" className="h-9 w-9 shrink-0 rounded-xl" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold">{msg.title}</p>
          <p className="text-muted">{msg.body}</p>
        </div>
      </div>
      <button onClick={() => setN((x) => x + 1)} className="mt-1.5 text-xs font-medium text-ink-600 underline-offset-2 hover:underline dark:text-ink-300">
        Un autre exemple
      </button>
    </div>
  );
}

export function ReminderPanel() {
  const s = useSettings();
  const [sup, setSup] = useState<ReminderSupport | null>(null);
  const [busy, setBusy] = useState(false);
  const on = !!s.reminders?.enabled;

  useEffect(() => {
    reminderSupport().then(setSup).catch(() => setSup({ ok: false, reason: "unsupported" }));
  }, [on]);

  async function toggle(v: boolean) {
    setBusy(true);
    try {
      if (v) {
        const r = await enableReminders();
        toast(r.message, r.ok ? "ok" : "err");
      } else {
        await disableReminders();
        toast("Rappels désactivés. On se fera discrets.");
      }
    } finally {
      setBusy(false);
    }
  }

  const note = !sup
    ? null
    : !sup.ok
      ? {
          unsupported: "Ce navigateur ne permet pas les notifications.",
          "ios-install": "Sur iPhone, les notifications ne marchent que depuis l'appli installée : bouton Partager → « Sur l'écran d'accueil », puis ouvre Fluent30 depuis l'icône.",
          denied: "Les notifications sont bloquées pour ce site : autorise-les dans les réglages du navigateur.",
        }[sup.reason]
      : !sup.push && !sup.local
        ? "Les rappels seront disponibles dès que le serveur de notifications sera configuré (voir CONFIGURATION.md)."
        : null;

  return (
    <Panel>
      <h2 className="font-semibold">Rappels du jour</h2>
      <p className="mb-3 text-sm text-muted">Un message drôle (et jamais culpabilisant) en fin de journée, seulement si tu n&apos;as pas pratiqué. Un par jour maximum.</p>
      <Toggle checked={on} onChange={(v) => !busy && toggle(v)} label="M'envoyer un rappel le soir" hint={on ? (s.reminders?.mode === "push" ? "Actif : envoyé vers 18–19 h si rien n'est fait." : "Actif sur ce téléphone.") : undefined} />
      {note && <p className="mt-2 rounded-xl bg-sun-100/70 p-2.5 text-sm dark:bg-sun-500/15">{note}</p>}
      <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Exemple de rappel</p>
      <ReminderPreview />
      {on && (
        <Button
          size="sm"
          variant="secondary"
          className="mt-3"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              toast(await testReminder());
            } catch {
              toast("Impossible d'afficher la notification sur cet appareil.", "err");
            } finally {
              setBusy(false);
            }
          }}
        >
          Recevoir un rappel maintenant
        </Button>
      )}
    </Panel>
  );
}
