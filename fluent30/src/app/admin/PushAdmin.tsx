"use client";
// Admin: daily reminders (Web Push). Shows whether they are configured, generates the keys to paste into Vercel
// (displayed once, never stored here) and can run the daily send by hand.
import { useEffect, useState } from "react";
import { Button, Panel } from "@/components/ui";

export function PushAdmin({ headers }: { headers: () => Promise<HeadersInit> }) {
  const [cfg, setCfg] = useState<{ enabled: boolean; reason?: string } | null>(null);
  const [keys, setKeys] = useState<Record<string, string> | null>(null);
  const [run, setRun] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/push/config").then((r) => r.json()).then(setCfg).catch(() => setCfg(null));
  }, []);

  return (
    <Panel className="space-y-3">
      <h2 className="font-semibold">Rappels du soir (notifications)</h2>
      <p className="text-sm">
        État :{" "}
        {cfg?.enabled ? <b className="text-mint-700">actifs</b> : cfg?.reason === "no_storage" ? <b>clés présentes, sauvegarde Supabase manquante</b> : <b>non configurés</b>}
      </p>
      {!cfg?.enabled && (
        <>
          <p className="text-sm text-muted">
            Génère les clés, puis ajoute ces 3 variables dans Vercel (Settings → Environment Variables), avec la sauvegarde Supabase, et redéploie.
            La clé privée et le secret ne sont affichés qu&apos;ici, une seule fois.
          </p>
          <Button
            size="sm"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await fetch("/api/push/keys", { method: "POST", headers: await headers() });
                if (r.ok) setKeys(await r.json());
              } finally {
                setBusy(false);
              }
            }}
          >
            Générer les clés de notification
          </Button>
          {keys && (
            <dl className="space-y-2 rounded-xl bg-surface-2 p-3 text-xs">
              {Object.entries(keys).map(([k, v]) => (
                <div key={k}>
                  <dt className="font-semibold">{k}</dt>
                  <dd className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 break-all">{v}</code>
                    <button className="shrink-0 rounded-lg border border-line px-2 py-1" onClick={() => navigator.clipboard?.writeText(v)}>Copier</button>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
      {cfg?.enabled && (
        <Button
          size="sm"
          variant="secondary"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await fetch("/api/push/cron", { headers: await headers() });
              const j = await r.json();
              setRun(r.ok ? `${j.checked} appareils vérifiés, ${j.sent} rappels envoyés, ${j.removed} abonnements expirés supprimés.` : j.error?.message ?? "Échec.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Lancer l&apos;envoi du soir maintenant
        </Button>
      )}
      {run && <p className="text-sm">{run}</p>}
    </Panel>
  );
}
