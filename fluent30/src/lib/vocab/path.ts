// Step-by-step vocabulary path A1 → C1 (Pareto principle: the most useful words first).
// Instead of facing 10,000 entries, the learner follows a curated selection per level, cut into small steps of
// 20 words. Order = real frequency for core words (spoken-English rank), then the most broadly useful categories
// (words, verbs, everyday phrases) before nuances (idioms, slang). The rest stays available in the universes.
import type { Cefr } from "../types";
import { CEFR_LEVELS } from "./core";
import type { LexEntry } from "./lexicon-full";
import { UNIVERSES } from "./universes";

export const STEP_SIZE = 20;
/** words per level in the path (the essentials; everything else remains explorable) */
export const LEVEL_QUOTA: Record<Cefr, number> = { A1: 400, A2: 600, B1: 800, B2: 800, C1: 600 };
export const LEVEL_GOAL: Record<Cefr, string> = {
  A1: "Les mots essentiels pour se débrouiller",
  A2: "Les situations courantes de la vie",
  B1: "L'autonomie dans les conversations",
  B2: "Des échanges riches et naturels",
  C1: "Les nuances et les expressions",
};

// grammar words are learnt in the lessons, not as vocabulary flashcards
const SKIP_POS = new Set(["det", "pron", "prep", "num", "interj", "conj", "modal", "aux"]);
export const FUNCTION_WORDS = new Set(["not", "so", "there", "more", "as", "than", "such", "else", "off", "own", "even", "still", "quite", "just", "very", "much", "many", "too", "also", "only", "ever", "yet", "be", "do", "will", "would", "can", "could", "may", "might", "must", "shall", "should", "let"]);
const CAT_WEIGHT: Record<string, number> = {
  word: 0, verb: 0, irregular: 0, adjective: 0, adverb: 0, phrase: 0, connector: 0,
  phrasal: 1, collocation: 1,
  native: 2, ukus: 2, falsefriend: 1,
  idiom: 3, slang: 3,
};

/** Usefulness order inside a level: frequency rank for core words, then category, then authoring order. */
export function usefulness(e: LexEntry): number {
  // plain words first (real frequency for the core lexicon, then the extended entries), then word partnerships,
  // then nuances (UK/US, native expressions), idioms and slang last
  return (CAT_WEIGHT[e.cat] ?? 1) * 100_000 + (e.core ? e.rank : 4_000 + e.rank);
}

export interface PathStep {
  level: Cefr;
  index: number; // 0-based within the level
  words: LexEntry[];
  /** main universes of the step (to give it a recognisable theme) */
  themes: string[];
}

export type Path = Record<Cefr, PathStep[]>;

export function buildPath(lex: LexEntry[]): Path {
  const out = {} as Path;
  for (const level of CEFR_LEVELS) {
    const words = lex
      .filter((e) => e.level === level && !SKIP_POS.has(e.pos) && !FUNCTION_WORDS.has(e.lemma) && e.en.length <= 40)
      .sort((a, b) => usefulness(a) - usefulness(b))
      .slice(0, LEVEL_QUOTA[level]);
    const steps: PathStep[] = [];
    for (let i = 0; i < words.length; i += STEP_SIZE) {
      const chunk = words.slice(i, i + STEP_SIZE);
      const count = new Map<string, number>();
      for (const w of chunk) for (const u of w.unis) count.set(u, (count.get(u) ?? 0) + 1);
      const themes = [...count].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([u]) => UNIVERSES.find((x) => x.id === u)?.fr ?? u);
      steps.push({ level, index: steps.length, words: chunk, themes });
    }
    out[level] = steps;
  }
  return out;
}

export function stepId(s: Pick<PathStep, "level" | "index">): string {
  return `${s.level}:${s.index}`;
}

export function findStep(path: Path, id: string): PathStep | undefined {
  const [level, idx] = id.split(":");
  return path[level as Cefr]?.[Number(idx)];
}

/** A step is done when (almost) all its words have been found at least once: ≥ 90 %, so one stubborn word never blocks. */
export const STEP_DONE_RATIO = 0.9;
