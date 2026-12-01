"use client";
// Shortcut used by the daily plan: opens the current step of the guided vocabulary path.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui";
import { getLevelState } from "@/lib/vocab/engine";
import { loadSpace, pathProgress, pathStartLevel } from "@/lib/vocab/space";

export default function NextStep() {
  const router = useRouter();
  useEffect(() => {
    (async () => {
      const pp = pathProgress(await loadSpace());
      const level = pathStartLevel(pp, (await getLevelState()).level);
      const L = pp.levels[level];
      router.replace(L.done ? "/vocab/path" : `/vocab/play?path=${level}:${L.current}&size=10`);
    })().catch(() => router.replace("/vocab"));
  }, [router]);
  return (
    <div className="flex justify-center py-20 text-ink-500">
      <Spinner className="h-8 w-8" />
    </div>
  );
}
