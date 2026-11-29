"use client";
// Guided vocabulary path A1 → C1: one step at a time, the most useful words first.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button, PageHeader, Spinner, cx } from "@/components/ui";
import { useSpace } from "@/components/vocab/common";
import { CEFR_LEVELS } from "@/lib/vocab/core";
import { getLevelState } from "@/lib/vocab/engine";
import { LEVEL_GOAL } from "@/lib/vocab/path";
import { pathProgress, pathStartLevel } from "@/lib/vocab/space";
import type { Cefr } from "@/lib/types";

export default function PathPage() {
  const data = useSpace();
  const pp = useMemo(() => (data ? pathProgress(data.sp) : null), [data]);
  const [level, setLevel] = useState<Cefr | null>(null);
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    if (!pp || level) return;
    getLevelState().then((s) => setLevel(pathStartLevel(pp, s.level)));
  }, [pp, level]);

  if (!pp || !level || !data)
    return (
      <div className="flex justify-center py-20 text-ink-500">
        <Spinner className="h-8 w-8" />
      </div>
    );

  const L = pp.levels[level];
  const done = L.steps.slice(0, L.current);
  const cur = L.steps[L.current];
  const next = L.steps.slice(L.current + 1, L.current + 3);
  const later = Math.max(0, L.steps.length - L.current - 3);
  const curRows = cur ? cur.step.words.map((e) => ({ e, w: data.sp.byLemma.get(e.lemma) })) : [];

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Mon parcours de vocabulaire" back="/vocab" />
      <p className="-mt-2 mb-4 text-sm text-muted">Les mots les plus utiles d&apos;abord, 20 par étape. Le reste du vocabulaire reste à explorer librement, sans pression.</p>

      <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Niveau">
        {CEFR_LEVELS.map((l) => {
          const x = pp.levels[l];
          return (
            <button key={l} role="tab" aria-selected={l === level} onClick={() => { setLevel(l); setShowDone(false); }} className={cx("rounded-2xl border px-1 py-2 text-center transition", l === level ? "border-ink-600 bg-ink-600 text-white" : "border-line bg-surface")}>
              <span className="block text-sm font-semibold">{l}{x.done ? " ✓" : ""}</span>
              <span className={cx("block text-[10px]", l === level ? "text-white/75" : "text-muted")}>{Math.round((x.learned / Math.max(1, x.total)) * 100)} %</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-3xl border border-line bg-surface p-4">
        <p className="font-display text-lg font-semibold">Niveau {level} · {LEVEL_GOAL[level]}</p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-mint-500 transition-all duration-700" style={{ width: `${(L.learned / Math.max(1, L.total)) * 100}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-muted">{L.learned} mots trouvés sur {L.total} · {L.steps.length} étapes</p>
      </div>

      <ol className="relative mt-5 space-y-3 border-l-2 border-dashed border-line pl-5">
        {done.length > 0 && (
          <li>
            <span className="absolute -left-[9px] mt-1 h-4 w-4 rounded-full bg-mint-500" />
            <button onClick={() => setShowDone(!showDone)} className="text-sm font-medium text-mint-700 dark:text-mint-300">
              ✓ {done.length} étape{done.length > 1 ? "s" : ""} terminée{done.length > 1 ? "s" : ""} {showDone ? "▴" : "▾"}
            </button>
            {showDone && (
              <ul className="mt-2 space-y-1.5">
                {done.map((x) => (
                  <li key={x.step.index} className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2 text-sm">
                    <span>Étape {x.step.index + 1} · {x.step.themes.join(", ")}</span>
                    <Link href={`/vocab/play?path=${level}:${x.step.index}&size=10`} className="text-xs font-medium text-ink-600 dark:text-ink-300">Revoir</Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        )}

        {cur ? (
          <li className="animate-slide-up">
            <span className="absolute -left-[11px] mt-5 h-5 w-5 rounded-full border-4 border-surface bg-ink-600 ring-2 ring-ink-300" />
            <div className="rounded-3xl border-2 border-ink-300 bg-surface p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Étape actuelle</p>
              <p className="mt-1 font-display text-2xl font-semibold">Étape {cur.step.index + 1} sur {L.steps.length}</p>
              {cur.step.themes.length > 0 && <p className="text-sm text-muted">Surtout : {cur.step.themes.join(", ")}</p>}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {curRows.map(({ e, w }) => {
                  const found = w ? w.logs.some((l) => l.rating >= 3) : false;
                  return (
                    <span key={e.lemma} className={cx("rounded-full border px-2.5 py-1 text-sm", found ? "border-mint-300 bg-mint-100/70 text-mint-800 dark:bg-mint-600/20 dark:text-mint-200" : "border-line text-muted")}>
                      {found ? e.en : "·".repeat(Math.min(6, Math.max(3, e.en.length)))}
                    </span>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted">{cur.learned} / {cur.step.words.length} trouvés · étape validée à {Math.ceil(cur.step.words.length * 0.9)}</p>
              <Link href={`/vocab/play?path=${level}:${cur.step.index}&size=10`} className="mt-3 block">
                <Button className="w-full">{cur.learned ? "Continuer l'étape" : "Commencer l'étape"}</Button>
              </Link>
            </div>
          </li>
        ) : (
          <li>
            <span className="absolute -left-[11px] mt-1 h-5 w-5 rounded-full bg-mint-500" />
            <div className="rounded-3xl bg-mint-100/70 p-4 dark:bg-mint-600/15">
              <p className="font-display text-xl font-semibold">Niveau {level} terminé</p>
              <p className="mt-1 text-sm text-muted">Les mots continueront de revenir en révision pour bien s&apos;ancrer.</p>
              {CEFR_LEVELS[CEFR_LEVELS.indexOf(level) + 1] && (
                <Button className="mt-3 w-full" onClick={() => setLevel(CEFR_LEVELS[CEFR_LEVELS.indexOf(level) + 1])}>Passer au niveau {CEFR_LEVELS[CEFR_LEVELS.indexOf(level) + 1]}</Button>
              )}
            </div>
          </li>
        )}

        {next.map((x) => (
          <li key={x.step.index} className="opacity-60">
            <span className="absolute -left-[9px] mt-4 h-4 w-4 rounded-full bg-line" />
            <div className="rounded-2xl border border-line bg-surface p-3">
              <p className="font-medium">Étape {x.step.index + 1}</p>
              <p className="text-xs text-muted">{x.step.themes.join(", ")} · s&apos;ouvre après l&apos;étape {x.step.index}</p>
            </div>
          </li>
        ))}
        {later > 0 && <li className="text-sm text-muted">+ {later} étape{later > 1 ? "s" : ""} ensuite</li>}
      </ol>
      <p className="mt-6 text-xs text-muted">Une étape est validée quand tu as trouvé presque tous ses mots (90 %). Les mots déjà connus sont validés en un clin d&apos;œil : touche « Facile ».</p>
    </div>
  );
}
