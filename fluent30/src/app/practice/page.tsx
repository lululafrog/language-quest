"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { useT } from "@/hooks/useT";
import { useStatus } from "@/hooks/useStatus";
import { computeOverview } from "@/lib/progress";
import Link from "next/link";
import { LinkButton, ListGroup, ListRow, SectionHeader } from "@/components/ui";
import { UniverseArt } from "@/components/vocab/UniverseArt";
import { Icon } from "@/components/icons";

export default function PracticePage() {
  const t = useT();
  const status = useStatus();
  const o = useLiveQuery(() => computeOverview(), []);
  const due = o?.dueNow ?? 0;
  const aiNote = status && !status.ai ? t("Analyse automatique momentanément indisponible", "Automatic analysis unavailable for now") : undefined;

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-5">
        <h1 className="t-display">{t("Pratique", "Practice")}</h1>
        <p className="mt-1 text-sm text-muted">{t("70 % du temps : utiliser l'anglais, pas seulement l'apprendre.", "70% of the time: using English, not just studying it.")}</p>
      </header>

      <Link href="/vocab" className="mb-6 block overflow-hidden rounded-3xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
        <UniverseArt id="travel" className="block h-28 w-full" />
        <div className="p-4">
          <p className="font-display text-xl font-semibold">{t("Vocabulaire", "Vocabulary")}</p>
          <p className="text-sm text-muted">{due ? t(`${due} mots à réviser · 20 univers à explorer`, `${due} words to review · 20 universes`) : t("Apprendre, réviser et explorer 20 univers", "Learn, review and explore 20 universes")}</p>
        </div>
      </Link>
      {due > 0 && <LinkButton href="/vocab/play?mode=review&size=10" className="-mt-3 mb-6 w-full">{t(`Réviser ${Math.min(due, 10)} mots maintenant`, `Review ${Math.min(due, 10)} words now`)}</LinkButton>}

      <SectionHeader title={t("Ta vraie vie", "Your real life")} subtitle={t("Tes contenus restent privés", "Your content stays private")} />
      <ListGroup>
        <ListRow href="/practice/real-life" tone="sun" icon={<Icon name="camera" size={20} />} title="My Real Life English" subtitle={aiNote ?? t("Capture, message, menu, phrase entendue → mini-leçon", "Screenshot, message, menu, phrase heard → mini-lesson")} />
        <ListRow href="/practice/memories" tone="sun" icon={<Icon name="heart" size={20} />} title="Memory Cards" subtitle={aiNote ?? t("Tes photos deviennent des flashcards", "Your photos become flashcards")} />
        <ListRow href="/practice/journal" tone="sun" icon={<Icon name="pen" size={20} />} title="My English Journey" subtitle={t("Ton journal : version corrigée et version naturelle", "Your journal: corrected and natural versions")} />
        <ListRow href="/around" tone="sun" icon={<Icon name="eye" size={20} />} title={t("Autour de moi", "Around me")} subtitle={t("Mets un mot anglais sur ce que tu vois", "Name what you see in English")} />
      </ListGroup>

      <SectionHeader title={t("Jouer et parler", "Play and talk")} />
      <ListGroup>
        <ListRow href="/games" tone="coral" icon={<Icon name="game" size={20} />} title={t("Jeux", "Games")} subtitle={t("Sur tes mots les plus fragiles, avec explications", "On your weakest words, with explanations")} />
        <ListRow href="/chat" tone="coral" icon={<Icon name="chat" size={20} />} title={t("Conversations IA", "AI conversations")} subtitle={aiNote ?? t("Auberge, restaurant, rendez-vous, entretien…", "Hostel, restaurant, date, interview…")} />
      </ListGroup>

      <details className="group mt-6">
        <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl px-1 py-2 text-[15px] font-semibold text-fg/80 hover:text-fg">
          {t("Plus d'outils", "More tools")}
          <Icon name="chevron" size={18} className="text-muted transition group-open:rotate-90" />
        </summary>
        <ListGroup className="mt-2">
          <ListRow href="/listen" icon={<Icon name="headphones" size={20} />} title={t("Écoute", "Listening")} subtitle={t("Dialogues, dictées, accents", "Dialogues, dictation, accents")} />
          <ListRow href="/pronunciation" icon={<Icon name="mic" size={20} />} title={t("Prononciation", "Pronunciation")} subtitle={t("Les pièges des francophones", "French speakers' traps")} />
          <ListRow href="/camera" icon={<Icon name="camera" size={20} />} title={t("Traduction par l'appareil photo", "Camera translation")} subtitle={t("Vise un texte anglais, lis-le en français", "Point at English text, read it in French")} />
          <ListRow href="/translate" icon={<Icon name="translate" size={20} />} title={t("Traducteur", "Translator")} subtitle={t("Comprendre un message et y répondre", "Understand a message and reply")} />
          <ListRow href="/cards" icon={<Icon name="flashcards" size={20} />} title={t("Mes mots", "My words")} subtitle={o ? t(`${o.totalCards} mots · recherche et filtres`, `${o.totalCards} words`) : undefined} />
          <ListRow href="/cards/add" icon={<Icon name="plus" size={20} />} title={t("Ajouter un mot", "Add a word")} subtitle={t("Mot, phrase ou capture d'écran", "Word, sentence or screenshot")} />
        </ListGroup>
      </details>
    </div>
  );
}
