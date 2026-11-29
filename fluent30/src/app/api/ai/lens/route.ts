import { RefusalError, translateBlocks } from "@/lib/server/ai";
import { BadInput, withAi } from "@/lib/server/route";
import { recordFailure } from "@/lib/server/usage";
import { myMemoryTranslate } from "@/lib/server/free/mymemory";
import { freeErrorResponse } from "@/lib/server/free/respond";

// Camera translation. Input: text blocks read ON THE DEVICE (the photo never leaves the phone).
// Claude (one call for all blocks, natural French, OCR noise fixed) when available; otherwise the free MyMemory
// service block by block (literal), flagged engine "mymemory".
const MAX_BLOCKS = 24;
const MAX_CHARS = 2400;

export function POST(req: Request) {
  return withAi<{ blocks?: unknown }>("lens", req, async (b) => {
    if (!Array.isArray(b.blocks)) throw new BadInput("Aucun texte à traduire.");
    const blocks = b.blocks.filter((x): x is string => typeof x === "string").map((x) => x.replace(/\s+/g, " ").trim().slice(0, 400)).slice(0, MAX_BLOCKS);
    if (!blocks.length) throw new BadInput("Aucun texte à traduire.");
    if (blocks.join("").length > MAX_CHARS) throw new BadInput("Trop de texte d'un coup : rapproche-toi ou cadre une zone plus petite.");
    try {
      return { translations: await translateBlocks(blocks), engine: "ai" };
    } catch (e) {
      if (e instanceof RefusalError || e instanceof BadInput) throw e;
      recordFailure({ code: "fallback_mymemory", message: (e as Error)?.message?.slice(0, 120) ?? "ai unavailable", provider: "anthropic" });
    }
    try {
      const translations: string[] = [];
      for (const t of blocks) translations.push(t.length < 2 ? "" : (await myMemoryTranslate(t, "en")).translation);
      return { translations, engine: "mymemory" };
    } catch (e) {
      return freeErrorResponse(e);
    }
  });
}
