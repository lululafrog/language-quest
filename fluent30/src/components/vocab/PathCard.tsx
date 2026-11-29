"use client";
import Link from "next/link";
import { Button } from "@/components/ui";
import { STEP_SIZE } from "@/lib/vocab/path";
import type { PathProgress } from "@/lib/vocab/space";
import type { Cefr } from "@/lib/types";

/** "Mon parcours" — the one thing to do next: the current step of the guided path. */
export function PathCard({ pp, level }: { pp: PathProgress; level: Cefr }) {
  const L = pp.levels[level];
  const cur = L.steps[Math.min(L.current, L.steps.length - 1)];
  const started = cur && cur.learned > 0;
  return (
    <div className="overflow-hidden rounded-3xl bg-ink-700 p-5 text-white shadow-md">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-white/70">Mon parcours · niveau {level}</p>
        <Link href="/vocab/path" className="text-xs font-medium text-white/80 underline-offset-2 hover:underline">Voir le parcours ›</Link>
      </div>
      {L.done ? (
        <p className="mt-2 font-display text-2xl font-semibold">Niveau {level} terminé !</p>
      ) : (
        <>
          <p className="mt-2 font-display text-2xl font-semibold">Étape {L.current + 1} sur {L.steps.length}</p>
          <p className="mt-0.5 text-sm text-white/75">{STEP_SIZE} mots parmi les plus utiles{cur?.step.themes.length ? ` · ${cur.step.themes.join(", ")}` : ""}</p>
          <div className="mt-3 flex gap-1" aria-label={`${cur?.learned ?? 0} mots trouvés sur ${cur?.step.words.length ?? STEP_SIZE}`}>
            {cur?.step.words.map((_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i < cur.learned ? "bg-mint-300" : "bg-white/20"}`} />
            ))}
          </div>
        </>
      )}
      <Link href={L.done ? "/vocab/path" : `/vocab/play?path=${level}:${L.current}&size=10`} className="mt-4 block">
        <Button className="w-full bg-white text-ink-800 hover:bg-white/90">{L.done ? "Passer au niveau suivant" : started ? "Continuer l'étape" : "Commencer l'étape"}</Button>
      </Link>
    </div>
  );
}
