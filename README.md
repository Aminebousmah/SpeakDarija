# SpeakDarija

**Apprendre à parler le darija algérien, à voix haute : 30 leçons, 599 phrases avec leur audio, 27 dialogues à jouer et 3 h 20 de leçons à écouter les mains libres.**

**[Ouvrir l'application](https://aminebousmah.github.io/SpeakDarija/)**

Une application web installable, pensée pour le téléphone. Elle est écrite en JavaScript pur, sans framework, sans compte et sans serveur : tout se passe dans le navigateur.

![JavaScript](https://img.shields.io/badge/JavaScript-sans%20framework-F7DF1E?logo=javascript&logoColor=black)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)
![Hors ligne](https://img.shields.io/badge/hors%20ligne-Service%20Worker-006233)
![Web Speech API](https://img.shields.io/badge/Web%20Speech%20API-ar--DZ-4285F4)

![Accueil, carte d'une phrase et dialogue](docs/apercu.png)

## L'idée

Le darija est une langue orale. L'application fait donc parler : chaque phrase se lit en alphabet latin, en arabe et en français, s'écoute, se répète, puis revient dans les révisions.

Les sons absents du français sont notés comme dans les messages algériens : `3` pour ع, `7` pour ح, `9` pour ق.

## Le parcours

| Niveau | Leçons | Contenu |
|---|---:|---|
| **Bases** | 1 | Les sons du darija |
| **A1** | 11 | Saluer, se présenter, la famille, les nombres, le temps |
| **A2** | 12 | Présent, passé, futur, café, marché, travail, téléphone |
| **B1** | 3 | Impératif, expressions, tenir une vraie conversation |
| **Prière** | 3 | Ablutions, prière, Fatiha et petites sourates |

## Ce que fait l'application

- **Séance du jour** : 5 phrases nouvelles, mélangées à 12 révisions au maximum. Une phrase nouvelle est d'abord reconnue, puis produite.
- **Cinq types d'exercices** : traduire, comprendre à l'oreille, retrouver ce qu'on entend, remettre les mots dans l'ordre, dire la phrase au micro.
- **Jeu de rôle** : l'application dit les répliques d'un personnage, à toi de dire celles de l'autre.
- **Mode écouteurs** : le français, un silence pour répondre, puis la bonne réponse deux fois.
- **M'enregistrer** : ta voix, puis le modèle, pour comparer.
- **Lexique et grammaire** : recherche en français, en darija ou en arabe, et 13 fiches de grammaire.

## Comment ça marche

```mermaid
flowchart LR
    A["course.json<br/>30 leçons, 599 phrases"] --> B["app.js<br/>cartes, dialogues, exercices"]
    M["MP3<br/>phrases et leçons audio"] --> W["Service Worker<br/>cache hors ligne"] --> B
    B --> R["Reconnaissance vocale<br/>du navigateur, ar-DZ"]
    R --> C["Comparaison<br/>texte normalisé, Levenshtein"]
    C --> S["Répétition espacée<br/>localStorage"]
    S --> B
```

- **Répétition espacée.** Une phrase réussie revient après 1, 3, 7, 14, 30, 60 puis 120 jours. Une phrase ratée recule de deux étapes et revient 10 minutes plus tard.
- **Prononciation.** Le texte entendu par le navigateur est débarrassé de ses voyelles brèves, certaines lettres proches sont confondues, puis il est comparé à la phrase attendue. À partir de 60 % de ressemblance, c'est validé.
- **Mauvaises réponses crédibles.** Les choix proposés ont à peu près la même longueur que la bonne réponse et viennent d'abord de la même leçon.
- **Audio hors ligne.** Un fichier est mis en cache à la première écoute, ou tout d'un coup depuis les réglages (environ 90 Mo). Le Service Worker découpe lui-même les fichiers en cache, pour que l'avance rapide marche sans réseau.
- **Voix natives.** Un pack de voix enregistrées peut être importé dans les réglages. Il reste sur l'appareil et n'est pas fourni ici.

## Installer sur le téléphone

Ouvre [l'application](https://aminebousmah.github.io/SpeakDarija/), puis **Plus → Installer l'app** : la marche à suivre s'adapte à ton navigateur. Pour tout avoir hors ligne : **Plus → Réglages → Tout télécharger**.

## Lancer en local

```bash
git clone https://github.com/Aminebousmah/SpeakDarija.git
cd SpeakDarija
python -m http.server 8080     # http://localhost:8080
```

Rien à installer ni à compiler. Un serveur local reste nécessaire, car `file://` bloque le chargement des leçons.

## Structure

```
index.html              page unique et barre de navigation
app.js                  toute l'application : leçons, exercices, audio, révisions
style.css               thèmes clair et sombre
sw.js                   cache hors ligne
data/course.json        leçons, phrases, dialogues, règles
data/media.json         liste des fichiers audio à télécharger
audio/                  1 599 extraits, phrase par phrase
episodes/               29 leçons audio complètes
```

## Limites

- **Voix de synthèse.** Elle est proche du parler algérien, sans être parfaite. Un bouton ⚑ permet de signaler une phrase douteuse, et les natifs restent la référence.
- **La reconnaissance juge les mots, pas l'accent.** Elle dépend du navigateur et demande internet. Quand elle manque, l'application passe en auto-évaluation.
- **Progression liée à l'appareil.** Elle se copie à la main vers un autre téléphone, et l'import remplace ce qui s'y trouvait.
- **Récitations en ligne.** Les versets sont lus depuis everyayah.com, et ne sont disponibles hors ligne qu'après une première écoute ou un téléchargement complet.
- **Pas de tests automatisés.** Les scripts qui génèrent le cours et l'audio ne sont pas dans ce dépôt.

## Crédits

Voix de synthèse : Microsoft Ismael et Amina (arabe algérien), Yvette (français). Récitations du Coran : [everyayah.com](https://everyayah.com), par Yassin Al-Jazairi (Warsh) et Mishary Alafasy (Hafs).

Aucune licence n'est définie pour le moment : toute réutilisation requiert l'accord de l'auteur.
