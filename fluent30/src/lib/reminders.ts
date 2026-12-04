// Daily reminder messages: funny, kind, never guilt-tripping (original texts written for Fluent30).
// Shared by the server (Web Push: generic messages only, no personal data) and the device (personalised).

export interface ReminderContext {
  /** consecutive days with practice (0 = none) */
  streak?: number;
  /** a word due for review */
  word?: string;
  /** French translation of that word */
  wordFr?: string;
  /** home destination (French name) */
  dest?: string;
  /** learner's first name */
  name?: string;
}

export interface Reminder {
  title: string;
  body: string;
  url: string;
}

type Tpl = { title: string; body: string; needs?: (keyof ReminderContext)[] };

export const REMINDERS: Tpl[] = [
  // --- generic (also used by the server)
  { title: "Knock knock 🚪", body: "Who's there? Ta leçon d'anglais. Elle attend sur le paillasson depuis ce matin." },
  { title: "Ton avatar s'ennuie", body: "Il fait les cent pas dans sa chambre. En anglais, on dit « he's bored ». Viens l'occuper 5 minutes ?" },
  { title: "Breaking news 📰", body: "Une personne formidable n'a pas encore fait son anglais aujourd'hui. Les experts restent optimistes." },
  { title: "Shakespeare a une question", body: "Il a écrit 37 pièces. On te demande juste 5 minutes. To be or not to be… connecté ?" },
  { title: "Ta valise t'attend 🧳", body: "Elle est seule à l'aéroport et commence à parler aux autres valises. Viens la chercher !" },
  { title: "Petit rappel très poli", body: "Excuse me, sorry to bother you, would you possibly have a minute for some English? (Oui, on est très britanniques ce soir.)" },
  { title: "Le thé est servi ☕", body: "Il refroidit pendant qu'on parle. Une petite session avant qu'il soit froid ?" },
  { title: "Tes flashcards ont fait une réunion", body: "Ordre du jour : « Est-ce qu'elle nous a oubliées ? » Réponds-leur avant le vote." },
  { title: "Défi du jour", body: "Faire 5 minutes d'anglais avant que ton téléphone affiche la prochaine notif inutile. Prêt(e) ?" },
  { title: "Procrastinate (v.)", body: "Remettre à plus tard. Bravo, tu maîtrises la définition par la pratique 😏 Et si on passait à la suite ?" },
  { title: "Météo de ton anglais 🌤️", body: "Ciel dégagé, motivation en hausse, 5 minutes de révision prévues en fin de journée. Bonne nouvelle : c'est maintenant." },
  { title: "Les phrasal verbs t'attendent", body: "Ils ne vont pas « figure out » tout seuls. On a essayé, ça ne marche pas." },
  { title: "Message de la Reine des mots", body: "We are not amused… pour l'instant. Une petite session et on reconsidère." },
  { title: "Spoiler alert", body: "À la fin de la session, tu connais plus de mots qu'au début. Incroyable retournement de situation." },
  { title: "Ton cerveau a appelé 🧠", body: "Il dit qu'il a de la place pour quelques mots de plus. Il a même fait le ménage." },
  { title: "Mission secrète 🕵️", body: "Objectif : apprendre 10 mots sans que personne ne s'en rende compte. Ce message s'autodétruira… dès que tu ouvres l'appli." },
  { title: "Un mot pour toi", body: "« Unstoppable » : inarrêtable. On pense à quelqu'un en particulier. Il manque juste ta session du jour." },
  { title: "Cinq minutes, chrono ⏱️", body: "Moins de temps qu'il n'en faut pour choisir une série. Et à la fin, tu comprends les sous-titres." },
  { title: "Nouvelles du jardin 🌱", body: "Tes plantes de vocabulaire ne fanent jamais. Mais elles adorent qu'on passe les voir." },
  { title: "Breaking: cat on keyboard 🐈", body: "Un chat a tapé « I should practise my English » sur ton clavier. Ce chat a raison." },
  { title: "Tea time ou English time ?", body: "Pourquoi choisir ? Fais les deux. Le thé est facultatif, l'anglais un peu moins." },
  { title: "Ton futur toi te remercie", body: "Celui qui commande sans stress dans un pub de Londres. Il dit « cheers » d'avance." },
  { title: "Allô, ici ta grammaire 📞", body: "Le present perfect voulait juste prendre des nouvelles. Il a beaucoup de choses à te raconter (depuis toujours)." },
  { title: "Pas de panique", body: "Une seule activité suffit pour aujourd'hui. Même en pyjama. Surtout en pyjama." },
  { title: "Fun fact", body: "Le mot « nice » voulait dire « idiot » au Moyen Âge. Les mots évoluent, toi aussi : 5 minutes pour le prouver ?" },
  { title: "Your English is calling", body: "Il laisse sonner, il laisse sonner… Décroche avant la messagerie ! 📲" },
  { title: "Le dico a le cafard", body: "Personne ne l'a ouvert aujourd'hui. Il se console avec des synonymes de « triste ». Viens lui remonter le moral." },
  { title: "Embarquement immédiat ✈️", body: "Vol FL30 à destination de « Anglais courant ». Dernier appel pour les passagers du jour." },
  // --- personalised (on the device only)
  { title: "Ta série de {streak} jours 🔥", body: "Ce serait dommage de la casser pour un épisode de série. Juste un, promis, après l'anglais.", needs: ["streak"] },
  { title: "{streak} jours d'affilée !", body: "Tu es en feu (au sens figuré, rassure-toi). Une petite session pour garder la flamme ?", needs: ["streak"] },
  { title: "« {word} » se pose des questions", body: "Il se demande si tu te souviens qu'il veut dire « {wordFr} ». Prouve-lui que oui !", needs: ["word", "wordFr"] },
  { title: "Avis de recherche 🔎", body: "Le mot « {word} » a été vu pour la dernière fois dans tes flashcards. Récompense : un cerveau plus musclé.", needs: ["word"] },
  { title: "Nouvelles de {dest}", body: "Les habitants te saluent et demandent quand tu reviens. Ta prochaine mission est prête !", needs: ["dest"] },
  { title: "Hello {name} 👋", body: "Rien de grave, on voulait juste prendre de tes nouvelles. Et de celles de ton anglais.", needs: ["name"] },
  { title: "{name}, petite question", body: "Tu préfères 5 minutes d'anglais maintenant, ou 5 minutes d'anglais maintenant ? (On t'a laissé le choix.)", needs: ["name"] },
];

const fill = (s: string, ctx: ReminderContext) => s.replace(/\{(\w+)\}/g, (_, k: keyof ReminderContext) => String(ctx[k] ?? ""));

/** Messages usable with this context (personalised ones only when their data exists). */
export function availableReminders(ctx: ReminderContext): Tpl[] {
  return REMINDERS.filter((r) => !r.needs || r.needs.every((k) => ctx[k] !== undefined && ctx[k] !== "" && !(k === "streak" && (ctx.streak ?? 0) < 2)));
}

/** Message of the day: varies every day, personalised messages favoured when available. */
export function pickReminder(ctx: ReminderContext, seed: number): Reminder {
  const list = availableReminders(ctx);
  const personal = list.filter((r) => r.needs);
  // one day in two a personalised message (when possible), otherwise a generic one
  const pool = personal.length && seed % 2 === 0 ? personal : list.filter((r) => !r.needs);
  const r = pool[Math.abs(seed * 7 + Math.floor(seed / 3)) % pool.length];
  return { title: fill(r.title, ctx), body: fill(r.body, ctx), url: "/" };
}

/** Day number (local) used as seed: a different message each day. */
export function daySeed(d = new Date()): number {
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000);
}

// ---------- When to send (server rule, shared for tests) ----------

/** Local calendar day (YYYY-MM-DD) and hour in a time zone. */
export function localDay(tz: string, now = new Date()): { day: string; hour: number } {
  let zone = tz;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
  } catch {
    zone = "Europe/Paris";
  }
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now).map((p) => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

/** Reminder rule: not practised today, nothing sent today, and it is the end of the day (from 17:00 local time). */
export function needsReminder(row: { tz: string; last_active: string | null; last_sent: string | null }, now = new Date(), fromHour = 17): boolean {
  const { day, hour } = localDay(row.tz, now);
  return hour >= fromHour && row.last_active !== day && row.last_sent !== day;
}

