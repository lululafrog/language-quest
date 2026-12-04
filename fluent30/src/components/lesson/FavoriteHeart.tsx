"use client";
// Heart to add / remove a lesson from the favourites (stored in the settings, so it follows the account).
import { cx, toast } from "@/components/ui";
import { useSettings } from "@/hooks/useSettings";
import { getSettings, saveSettings } from "@/lib/db";

export async function toggleFavoriteLesson(id: string): Promise<boolean> {
  const s = await getSettings();
  const fav = new Set(s.favoriteLessons ?? []);
  const on = !fav.has(id);
  if (on) fav.add(id);
  else fav.delete(id);
  await saveSettings({ favoriteLessons: [...fav] });
  return on;
}

export function FavoriteHeart({ id, title, size = 22, className }: { id: string; title: string; size?: number; className?: string }) {
  const s = useSettings();
  const on = (s.favoriteLessons ?? []).includes(id);
  return (
    <button
      type="button"
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const now = await toggleFavoriteLesson(id);
        toast(now ? "Ajouté à tes cours favoris" : "Retiré de tes favoris");
      }}
      aria-pressed={on}
      aria-label={on ? `Retirer « ${title} » des favoris` : `Ajouter « ${title} » aux favoris`}
      className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-90", on ? "text-coral-500" : "text-fg/35 hover:text-coral-400", className)}
    >
      <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={on ? "animate-pop" : undefined} aria-hidden>
        <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8.1 3.6 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.6 0 5.7 3.6 4.5 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
      </svg>
    </button>
  );
}
