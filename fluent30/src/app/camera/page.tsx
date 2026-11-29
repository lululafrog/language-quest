"use client";
// Camera translation, like a "lens": point the camera at English text (sign, menu, label, book page) and the French
// translation appears on top of it, live. Freeze a frame or import a photo for a sharper reading, see the full
// text, and add useful words to your vocabulary. Text is read on the device; the photo never leaves the phone.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Sheet, SpeakButton, Spinner, cx, toast } from "@/components/ui";
import { AddWordButton } from "@/components/vocab/AddWordButton";
import { errorMessage } from "@/lib/api";
import { LensReader, toCanvas, translateLensBlocks, usefulWords, type LensBlock, type LensEngine } from "@/lib/lens";

interface Overlay extends LensBlock {
  fr: string;
}
type Mode = "live" | "photo";

/** Where an image of size (iw, ih) is drawn inside a box (cw, ch) with object-fit cover / contain. */
function fit(iw: number, ih: number, cw: number, ch: number, cover: boolean) {
  const k = cover ? Math.max(cw / iw, ch / ih) : Math.min(cw / iw, ch / ih);
  return { k, ox: (cw - iw * k) / 2, oy: (ch - ih * k) / 2 };
}

/** Font size that lets the French text fit in the box of the English text (never spilling onto the next block). */
function fontFor(text: string, w: number, h: number): number {
  let fs = Math.min(26, Math.max(9, h * 0.62));
  for (; fs > 7; fs -= 0.5) {
    const perLine = Math.max(1, Math.floor((w - 8) / (fs * 0.53)));
    const lines = Math.ceil(text.length / perLine);
    if (lines * fs * 1.18 <= Math.max(h, fs * 1.25) * 1.08) break;
  }
  return fs;
}

const ENGINE_LABEL: Record<LensEngine, string> = {
  ai: "Traduction naturelle (IA)",
  mymemory: "Traduction simple (service gratuit, parfois littérale)",
  offline: "Hors connexion : seuls les mots connus sont traduits",
};

export default function CameraPage() {
  const video = useRef<HTMLVideoElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const reader = useRef<LensReader | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const busy = useRef(false);
  const lastScan = useRef(0);
  const empties = useRef(0);
  const [mode, setMode] = useState<Mode>("live");
  const [camState, setCamState] = useState<"starting" | "on" | "denied" | "unsupported">("starting");
  const [ready, setReady] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [live, setLive] = useState(true);
  const [overlays, setOverlays] = useState<Overlay[]>([]);
  const [src, setSrc] = useState<{ w: number; h: number; scale: number } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [engine, setEngine] = useState<LensEngine | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [list, setList] = useState(false);
  const [box, setBox] = useState({ w: 360, h: 640 });

  // on-device reader (downloaded once, then cached)
  useEffect(() => {
    const r = new LensReader();
    reader.current = r;
    r.init((p) => setLoadPct(p))
      .then(() => setReady(true))
      .catch(() => setError("Le lecteur de texte n'a pas pu se charger. Vérifie ta connexion (nécessaire la première fois)."));
    return () => {
      void r.close();
    };
  }, []);

  // container size (for placing translations)
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stopCamera = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setCamState("unsupported");
    try {
      setCamState("starting");
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play().catch(() => {});
      }
      setCamState("on");
    } catch {
      setCamState("denied");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starting the camera updates its status
    if (mode === "live") void startCamera();
    return () => stopCamera();
  }, [mode, startCamera, stopCamera]);

  const analyse = useCallback(async (canvas: HTMLCanvasElement, scale: number, iw: number, ih: number, final: boolean) => {
    if (!reader.current) return;
    const blocks = await reader.current.read(canvas);
    if (!blocks.length) {
      if (final || ++empties.current >= 2) setOverlays([]);
      if (final) setError("Aucun texte lisible ici. Rapproche-toi, évite les reflets et tiens le téléphone bien droit.");
      return;
    }
    empties.current = 0;
    try {
      const { fr, engine: e } = await translateLensBlocks(blocks.map((b) => b.text));
      setEngine(e);
      setError(null);
      setSrc({ w: iw, h: ih, scale });
      setOverlays(blocks.map((b, i) => ({ ...b, fr: fr[i] })));
    } catch (err) {
      setSrc({ w: iw, h: ih, scale });
      setOverlays(blocks.map((b) => ({ ...b, fr: "" })));
      setError(errorMessage(err));
    }
  }, []);

  // live loop: read a frame as soon as the previous one is done (at most every 1.2 s)
  useEffect(() => {
    if (mode !== "live" || !live || !ready || camState !== "on") return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      const v = video.current;
      if (v && v.videoWidth && !busy.current && Date.now() - lastScan.current > 1200 && document.visibilityState === "visible") {
        busy.current = true;
        lastScan.current = Date.now();
        try {
          const c = toCanvas(v, 960);
          await analyse(c, c.width / v.videoWidth, v.videoWidth, v.videoHeight, false);
        } catch {
          /* a frame can fail; the next one will be read */
        } finally {
          busy.current = false;
        }
      }
      if (!stop) setTimeout(tick, 250);
    };
    void tick();
    return () => {
      stop = true;
    };
  }, [mode, live, ready, camState, analyse]);

  async function freeze() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const full = toCanvas(v, 1920);
    setPhoto(full.toDataURL("image/jpeg", 0.9));
    setMode("photo");
    setOverlays([]);
    setWorking(true);
    try {
      const c = toCanvas(v, 1600);
      await analyse(c, c.width / v.videoWidth, v.videoWidth, v.videoHeight, true);
    } finally {
      setWorking(false);
    }
  }

  async function importPhoto(file: File) {
    const url = URL.createObjectURL(file);
    setPhoto(url);
    setMode("photo");
    setOverlays([]);
    setError(null);
    setWorking(true);
    const im = new Image();
    im.onload = async () => {
      try {
        const c = toCanvas(im, 1600);
        await analyse(c, c.width / im.naturalWidth, im.naturalWidth, im.naturalHeight, true);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setWorking(false);
      }
    };
    im.src = url;
  }

  function backToLive() {
    setPhoto(null);
    setOverlays([]);
    setError(null);
    setShowOriginal(false);
    setMode("live");
  }

  const place = src ? fit(src.w, src.h, box.w, box.h, mode === "live") : null;
  const fullText = overlays.map((o) => o.text).join("\n");

  return (
    <>
    <div className="fixed inset-0 z-30 flex flex-col bg-black text-white">
      {/* top bar */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-center gap-2 bg-gradient-to-b from-black/70 to-transparent px-3 pb-6 pt-[max(env(safe-area-inset-top),10px)]">
        <Link href="/translate" className="flex h-10 w-10 items-center justify-center rounded-full bg-black/40" aria-label="Fermer">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Anglais → Français</p>
          <p className="truncate text-[11px] text-white/70">{engine ? ENGINE_LABEL[engine] : ready ? "Vise un texte en anglais" : `Préparation du lecteur de texte… ${Math.round(loadPct * 100)} %`}</p>
        </div>
        {mode === "live" ? (
          <button onClick={() => setLive(!live)} className={cx("h-9 rounded-full px-3 text-xs font-semibold", live ? "bg-mint-500 text-white" : "bg-white/20")} aria-pressed={live}>
            {live ? "En direct" : "En pause"}
          </button>
        ) : (
          <button onClick={() => setShowOriginal(!showOriginal)} className="h-9 rounded-full bg-white/20 px-3 text-xs font-semibold" aria-pressed={showOriginal}>
            {showOriginal ? "Voir la traduction" : "Voir l'original"}
          </button>
        )}
      </div>

      {/* image + overlays */}
      <div ref={frame} className="relative flex-1 overflow-hidden">
        {mode === "live" ? (
          <video ref={video} playsInline muted autoPlay className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          photo && <img ref={img} src={photo} alt="Photo à traduire" className="absolute inset-0 h-full w-full object-contain" />
        )}
        {place && !showOriginal &&
          overlays.map((o, i) => {
            if (!o.fr) return null;
            const k = place.k / (src?.scale ?? 1);
            // keep the translation inside the visible frame (the camera image is cropped on the sides)
            const rx0 = Math.max(4, place.ox + o.bbox.x0 * k);
            const rx1 = Math.min(box.w - 4, place.ox + o.bbox.x1 * k);
            const x = rx0;
            const y = place.oy + o.bbox.y0 * k;
            const w = Math.max(48, rx1 - rx0);
            const h = Math.max(14, (o.bbox.y1 - o.bbox.y0) * k);
            const fs = fontFor(o.fr, w, h);
            return (
              <div
                key={i}
                className="absolute flex items-center justify-center overflow-hidden rounded-md bg-[#f6efe2] px-1 text-center font-medium leading-[1.18] text-[#23201b] shadow-[0_1px_4px_rgba(0,0,0,0.25)] transition-all duration-300"
                style={{ left: x - 2, top: y - 2, width: w + 4, height: Math.max(h + 4, fs * 1.3), fontSize: fs }}
              >
                {o.fr}
              </div>
            );
          })}
        {mode === "live" && camState === "on" && overlays.length === 0 && ready && !error && (
          <p className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-full bg-black/45 px-4 py-2 text-sm">Vise un texte en anglais…</p>
        )}
        {(camState === "denied" || camState === "unsupported") && mode === "live" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center">
            <p className="text-lg font-semibold">{camState === "denied" ? "L'accès à l'appareil photo est refusé" : "Appareil photo indisponible sur cet appareil"}</p>
            <p className="text-sm text-white/70">{camState === "denied" ? "Autorise la caméra pour ce site dans les réglages du navigateur, ou importe une photo." : "Importe une photo pour la traduire."}</p>
          </div>
        )}
        {(working || (!ready && !error)) && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/25">
            <Spinner className="h-9 w-9 text-white" />
          </div>
        )}
        {error && <p className="absolute inset-x-4 bottom-4 rounded-2xl bg-black/70 p-3 text-center text-sm">{error}</p>}
      </div>

      {/* bottom bar */}
      <div className="flex items-center justify-around gap-3 bg-black px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-3">
        <label className="flex h-12 min-w-[84px] cursor-pointer flex-col items-center justify-center rounded-2xl bg-white/10 px-3 text-[11px] font-medium">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></svg>
          Importer
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && importPhoto(e.target.files[0])} />
        </label>
        {mode === "live" ? (
          <button onClick={freeze} disabled={camState !== "on" || !ready} className="flex h-[68px] w-[68px] items-center justify-center rounded-full border-4 border-white/80 bg-white/15 transition active:scale-95 disabled:opacity-40" aria-label="Figer l'image et traduire">
            <span className="h-12 w-12 rounded-full bg-white" />
          </button>
        ) : (
          <button onClick={backToLive} className="flex h-[68px] min-w-[68px] items-center justify-center rounded-full bg-white px-4 text-sm font-semibold text-black">Nouvelle prise</button>
        )}
        <button onClick={() => setList(true)} disabled={!overlays.length} className="flex h-12 min-w-[84px] flex-col items-center justify-center rounded-2xl bg-white/10 px-3 text-[11px] font-medium disabled:opacity-40">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h10" /></svg>
          Texte
        </button>
      </div>

    </div>

      {/* full text, sentence by sentence, with words to add */}
      <Sheet open={list} onClose={() => setList(false)} title="Texte et traduction">
        <div className="space-y-3 text-fg">
          {overlays.map((o, i) => (
            <div key={i} className="rounded-2xl border border-line p-3">
              <p className="flex items-start gap-1">
                <span className="flex-1 font-medium">{o.text}</span>
                <SpeakButton text={o.text} size={16} />
              </p>
              <p className="mt-1 text-muted">{o.fr || "—"}</p>
              {o.text.split(" ").length <= 6 && <div className="mt-2 flex justify-end"><AddWordButton en={o.text.replace(/[.!?]+$/, "")} fr={o.fr || undefined} source="around" /></div>}
            </div>
          ))}
          {usefulWords(fullText).length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold">Mots utiles à retenir</p>
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {usefulWords(fullText).map((w) => (
                  <li key={w.en} className="flex items-center gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1"><b>{w.en}</b> <span className="text-sm text-muted">· {w.fr} · {w.level}</span></span>
                    <AddWordButton en={w.en} fr={w.fr} source="around" />
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              void navigator.clipboard?.writeText(overlays.map((o) => `${o.text}\n→ ${o.fr}`).join("\n\n")).then(() => toast("Copié"));
            }}
          >
            Copier le texte et la traduction
          </Button>
          <p className="text-xs text-muted">Le texte est lu sur ton téléphone : la photo n&apos;est jamais envoyée. Seul le texte est traduit.</p>
        </div>
      </Sheet>
    </>
  );
}
