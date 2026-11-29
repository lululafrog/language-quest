# Sources du vocabulaire intégré

## Listes de fréquence

L'ordre des mots (champ `rank`) suit au plus près les listes de fréquence de l'anglais **parlé** :

- **NGSL — New General Service List** (Browne, Culligan & Phillips) : les ~2 800 mots les plus utiles de l'anglais général, établis à partir d'un corpus de plus de 270 millions de mots.
- **NGSL-Spoken (NGSL-S)** : sous-liste d'environ 720 mots qui couvre la grande majorité de l'anglais parlé courant.
- Pour les cas limites, nous avons tenu compte de l'ordre observé dans la partie orale du British National Corpus (BNC).

Licence des listes NGSL : **Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)**, sur https://www.newgeneralservicelist.com.
Ces listes ont servi de **référence** pour l'ordre des mots ; aucune liste n'est copiée telle quelle. Concrètement :

- rangs 1 à ~300 : ordre proche de NGSL / NGSL-Spoken, avec quelques mots très utiles à l'oral remontés (`okay`, `yeah`, `sorry`, `please`…) ;
- au-delà : vocabulaire courant sélectionné d'après ces listes et **regroupé en partie par thème** (famille, nourriture, voyage…), donc l'ordre n'y reflète qu'approximativement la fréquence ;
- rangs 1714–3000 approximatifs, inspirés de NGSL (CC BY-SA 4.0) : verbes, phrasal verbs, noms, adjectifs, adverbes,
  nombres et expressions orales fréquents absents des listes précédentes (`vocab-4.ts` à `vocab-7.ts`) ;
- chaque entrée (3 000+) comporte une traduction française, une **définition simple en anglais** (≤ 12 mots,
  `vocab-details-*.ts` pour les rangs 1–1713), un exemple parlé et sa traduction, tous rédigés pour Fluent30.

Ce lexique est **commun à tous les utilisateurs** et embarqué dans l'application : il fonctionne hors ligne et
répond sans appel réseau ni IA (liseuse, traducteur, ajout de mots). Aucune donnée personnelle n'y est stockée.
- après dédoublonnage, le lexique intégré compte un peu plus de 3 000 entrées ; seul le palier « avancé » (au-delà de 3 000) est complété à la demande par l'IA.

Le rang affiché dans l'application est donc un **indicateur d'utilité**, pas une donnée de corpus.

## Contenu rédigé pour Fluent30

Les traductions françaises, les phrases d'exemple (orientées vers l'oral et les expressions toutes faites), leurs traductions, les thèmes et les transcriptions phonétiques (API, prononciation britannique) ont été écrits pour Fluent30. Ce contenu peut être enrichi dynamiquement par l'IA (variantes américaines, synonymes, illustrations).

## Paliers d'apprentissage

| Palier | Rangs |
| --- | --- |
| Les 100 mots essentiels | 1–100 |
| Les 500 mots les plus utiles | 101–500 |
| Les 1 000 mots fréquents | 501–1 000 |
| Les 2 000 mots fréquents | 1 001–~1 700 (lexique intégré) |
| Les 3 000 mots fréquents | générés par l'IA |
| Vocabulaire intermédiaire et avancé | au-delà de 3 000 |

## Mots connus et niveau CECRL

Le nombre de mots mémorisés **n'est pas** assimilé à un niveau CECRL (A1–C2). Les niveaux CECRL décrivent des compétences de communication : compréhension écrite et orale, expression écrite et orale, interaction. Le vocabulaire n'en est qu'un indicateur parmi d'autres. Fluent30 estime donc le niveau avec prudence, en combinant plusieurs compétences et des tests réguliers.

## Lexique étendu (≈ 10 000 entrées) et univers de vocabulaire

- **Contenu original** écrit pour Fluent30 (traductions, définitions, phrases d'exemple et leur traduction, astuces,
  notes de registre, faux amis, différences UK / US). Aucune entrée n'est copiée d'un dictionnaire ou d'une liste
  propriétaire ; le contenu appartient au projet et peut être réutilisé librement par lui.
- **Niveaux CECRL** : estimation éditoriale par entrée (jugement de niveau d'apprenant), pas une liste officielle.
- **Priorité 70 / 30** : environ 70 % d'éléments très courants de la vie réelle, 30 % d'éléments plus riches ou
  spécialisés. Cette proportion guide la sélection ; elle ne garantit pas la maîtrise de l'anglais.
- **Organisation** : 20 univers, ≈ 230 sous-thèmes (`src/lib/vocab/universes.ts`) ; chaque entrée a 1 à 4 sous-thèmes
  et une catégorie (mot, verbe, verbe irrégulier, phrasal verb, expression idiomatique, connecteur, familier,
  collocation, expression de natif, faux ami, phrase utile, UK / US).
- **Fichiers** : `lexicon/core-meta.json` (sous-thèmes et catégories des 3 374 mots du lexique intégré) et
  `lexicon/ext.json` (entrées étendues), chargés à la demande et disponibles hors ligne après la première visite.
- **Contrôles automatiques** (tests/vocab.test.ts) : pas de doublon, exemple contenant le mot, champs obligatoires,
  note obligatoire pour les faux amis et les différences UK / US, chaque sous-thème alimenté.

## Lecture de texte sur image (sur l'appareil)

`public/tesseract/` : moteur Tesseract.js 5.1.1 (worker et cœurs LSTM, licence Apache-2.0) et modèle anglais
« 4.0.0_best_int » du projet tessdata (Apache-2.0, paquet npm @tesseract.js-data/eng, MIT pour l'empaquetage).
Servis par l'application elle-même (aucun CDN tiers) et conservés hors ligne par le service worker.
