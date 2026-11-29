"use client";
// Camera translation ("lens"): text is read ON THE DEVICE (Tesseract.js) with its position, then translated by
// /api/ai/lens (AI when configured, otherwise the free service). The photo never leaves the phone: only the short
// text blocks are sent. A persistent reader is reused between live frames for speed.
import { postApi } from "./api";
import { lexWord } from "./vocab/words";
import { splitAlternatives } from "./text";
import { FUNCTION_WORDS } from "./vocab/path";

/** Reader files served by the app itself (no third-party CDN; cached by the service worker → works offline).
 * tesseract.js 5.1.1 worker, LSTM cores (Apache-2.0) and the compact English model "4.0.0_best_int" (Apache-2.0). */
export const TESSERACT_PATHS = { workerPath: "/tesseract/worker.min.js", corePath: "/tesseract/core", langPath: "/tesseract/lang" };

export interface LensBlock {
  text: string;
  /** position in the analysed image (pixels) */
  bbox: { x0: number; y0: number; x1: number; y1: number };
  lines: number;
  conf: number;
}

type TLine = { text: string; confidence: number; bbox: LensBlock["bbox"] };
type TWorker = {
  recognize: (img: HTMLCanvasElement, opts?: object, output?: object) => Promise<{ data: { blocks: { paragraphs: { text: string; confidence: number; bbox: LensBlock["bbox"]; lines: TLine[] }[] }[] | null } }>;
  terminate: () => Promise<unknown>;
};

export class LensReader {
  private worker: TWorker | null = null;
  private starting: Promise<TWorker> | null = null;

  /** Loads the on-device reader (≈ 13 MB the first time, then cached by the browser). */
  init(onProgress?: (p: number) => void): Promise<TWorker> {
    if (this.worker) return Promise.resolve(this.worker);
    this.starting ??= import("tesseract.js").then(async ({ createWorker }) => {
      const w = (await createWorker("eng", 1, {
        ...TESSERACT_PATHS,
        logger: (m: { status: string; progress: number }) => {
          if (/loading|initializ/.test(m.status)) onProgress?.(m.progress);
        },
      })) as unknown as TWorker;
      this.worker = w;
      return w;
    });
    return this.starting;
  }

  async read(canvas: HTMLCanvasElement): Promise<LensBlock[]> {
    const w = await this.init();
    const { data } = await w.recognize(canvas, {}, { blocks: true, text: true });
    const out: LensBlock[] = [];
    for (const b of data.blocks ?? [])
      for (const p of b.paragraphs)
        for (const seg of segments(p.lines.length ? p.lines : [{ text: p.text, confidence: p.confidence, bbox: p.bbox }])) {
          const text = seg.map((l) => l.text).join(" ").replace(/\s+/g, " ").trim();
          const conf = seg.reduce((a, l) => a + l.confidence, 0) / seg.length;
          // keep real text: enough letters, decent confidence
          const letters = (text.match(/[a-zA-Z]/g) ?? []).length;
          if (letters < 2 || conf < 45 || letters / Math.max(1, text.length) < 0.45) continue;
          const bbox = { x0: Math.min(...seg.map((l) => l.bbox.x0)), y0: Math.min(...seg.map((l) => l.bbox.y0)), x1: Math.max(...seg.map((l) => l.bbox.x1)), y1: Math.max(...seg.map((l) => l.bbox.y1)) };
          out.push({ text, bbox, lines: seg.length, conf });
        }
    return out.slice(0, 24);
  }

  async close() {
    await this.worker?.terminate().catch(() => {});
    this.worker = null;
    this.starting = null;
  }
}

/**
 * Splits a paragraph into statements the way a sign is read: a change of text size (title vs subtitle) or a clear
 * vertical gap starts a new block; lines of the same sentence stay together.
 */
function segments(lines: TLine[]): TLine[][] {
  const out: TLine[][] = [];
  let cur: TLine[] = [];
  for (const l of lines) {
    const prev = cur[cur.length - 1];
    if (prev) {
      const hp = prev.bbox.y1 - prev.bbox.y0;
      const hl = l.bbox.y1 - l.bbox.y0;
      const ratio = Math.max(hp, hl) / Math.max(1, Math.min(hp, hl));
      const gap = l.bbox.y0 - prev.bbox.y1;
      const sentenceEnded = /[.!?:]$/.test(prev.text.trim());
      if (ratio > 1.3 || gap > Math.min(hp, hl) * 0.55 || (sentenceEnded && gap > Math.min(hp, hl) * 0.25)) {
        out.push(cur);
        cur = [];
      }
    }
    cur.push(l);
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Draws a video frame / image into a canvas, downscaled to at most `max` px wide (faster reading). */
export function toCanvas(src: HTMLVideoElement | HTMLImageElement, max = 1280): HTMLCanvasElement {
  const iw = src instanceof HTMLVideoElement ? src.videoWidth : src.naturalWidth;
  const ih = src instanceof HTMLVideoElement ? src.videoHeight : src.naturalHeight;
  const k = Math.min(1, max / Math.max(1, iw));
  const c = document.createElement("canvas");
  c.width = Math.round(iw * k);
  c.height = Math.round(ih * k);
  const ctx = c.getContext("2d")!;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export type LensEngine = "ai" | "mymemory" | "offline";
const memo = new Map<string, string>();

/** Translates blocks (cached: the same sign seen in 20 frames is translated once). */
export async function translateLensBlocks(texts: string[]): Promise<{ fr: string[]; engine: LensEngine }> {
  const todo = [...new Set(texts.filter((t) => !memo.has(t)))];
  let engine: LensEngine = "ai";
  if (todo.length) {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      engine = "offline";
      for (const t of todo) {
        const w = t.split(" ").length <= 3 ? lexWord(t.toLowerCase().replace(/[^a-z' -]/g, "").trim()) : undefined;
        if (w) memo.set(t, splitAlternatives(w.fr)[0] ?? w.fr);
      }
    } else {
      const r = await postApi<{ translations: string[]; engine: "ai" | "mymemory" }>("/api/ai/lens", { blocks: todo });
      engine = r.engine;
      todo.forEach((t, i) => memo.set(t, r.translations[i] ?? ""));
      if (memo.size > 600) memo.delete(memo.keys().next().value as string);
    }
  }
  return { fr: texts.map((t) => memo.get(t) ?? ""), engine };
}

/** Words of a text that exist in the shared lexicon (to add them to one's vocabulary). */
export function usefulWords(text: string, max = 8): { en: string; fr: string; level: string }[] {
  const seen = new Set<string>();
  const out: { en: string; fr: string; level: string }[] = [];
  for (const raw of text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []) {
    const w = lexWord(raw) ?? lexWord(raw.replace(/(ies)$/, "y").replace(/(es|s|ed|ing)$/, ""));
    if (!w || seen.has(w.lemma) || FUNCTION_WORDS.has(w.lemma) || ["det", "pron", "prep", "conj", "num", "modal"].includes(w.pos) || (w.level === "A1" && w.rank < 300)) continue;
    seen.add(w.lemma);
    out.push({ en: w.en, fr: splitAlternatives(w.fr)[0] ?? w.fr, level: w.level });
    if (out.length >= max) break;
  }
  return out;
}
