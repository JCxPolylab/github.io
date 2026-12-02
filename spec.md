# Format « ardoise-module » (version 1)

Un module est **un objet JSON**. Tout ce que l'application affiche (cours, cartes, exercices, examen) vient de cet objet : on ajoute un sujet en ajoutant un module, sans toucher au code.

## Structure générale

```json
{
  "format": "ardoise-module",
  "version": 1,
  "id": "maths-derivation",
  "title": "Dérivation",
  "subject": "Mathématiques",
  "level": "Première",
  "description": "Nombre dérivé, dérivées usuelles, variations.",
  "icon": "∂",
  "color": "bleu",
  "course": [],
  "cards": [],
  "exercises": [],
  "exam": { "questions": 10, "duration": 15, "passingScore": 50, "scale": 20 },
  "assets": {}
}
```

| Champ | Rôle |
|---|---|
| `title` | **Obligatoire.** Titre du module. |
| `id` | Identifiant stable : minuscules, chiffres et tirets. Déduit du titre s'il manque. À l'import, un module de même `id` remplace ou complète l'existant. |
| `subject`, `level`, `description` | Matière, niveau, résumé en une phrase. |
| `icon` | Un ou deux caractères : lettre, symbole ou émoji. |
| `color` | `bleu`, `orange`, `turquoise`, `jaune`, `rose`, `vert`, `violet` ou `rouge`. |
| `course` | Parties du cours (onglet Cours). |
| `cards` | Cartes à mémoriser (onglet Mémoriser). |
| `exercises` | Exercices (onglets Exercices et Examen). |
| `exam` | Réglages de l'examen. Facultatif. |
| `assets` | Images nommées, utilisables partout sous la forme `asset:nom`. |

Chaque partie, carte ou exercice peut porter un `id` court, unique dans sa liste (`"s1"`, `"c1"`, `"q1"`…). La progression de l'élève est rattachée à ces `id` : gardez-les quand vous modifiez un module. S'ils manquent, ils sont créés automatiquement.

Donnez un thème (`topic`) à chaque carte et à chaque exercice : l'élève choisit par thème ce qu'il mémorise, ce sur quoi il s'entraîne et ce qui tombe à l'examen. Quelques intitulés courts suffisent (3 à 8 par module), les mêmes pour les cartes et les exercices, écrits partout de la même façon.

## Texte : Markdown et formules

Tous les textes (cours, énoncés, choix, explications, cartes) acceptent :

- du Markdown : `**gras**`, `*italique*`, listes, tableaux, `## sous-titres`, `==surligné==`, blocs de code ;
- des formules LaTeX : `$x^2$` dans le texte, `$$ … $$` sur une ligne à part ; la chimie avec `$\ce{2H2 + O2 -> 2H2O}$` ;
- la virgule décimale : `$3,14$` s'affiche correctement ;
- des images : `![description](asset:nom)`.

**Dans le JSON, chaque antislash d'une formule est doublé** : `"$\\frac{1}{2}$"`, `"$\\vec{u}$"`.

Encadrés de cours (une ligne d'en-tête, puis des lignes commençant par `>`) :

~~~markdown
> [!definition] Nombre dérivé
> Le nombre dérivé de $f$ en $a$ est la limite du taux de variation.
~~~

Types d'encadrés : `definition`, `theoreme`, `propriete`, `formule`, `a-retenir`, `methode`, `exemple`, `remarque`, `attention`, `astuce`.

Courbe de fonction (bloc `graph`) : une fonction par ligne, fenêtre facultative, points facultatifs.

~~~markdown
```graph
f(x) = x^2 - 2*x
g(x) = 2*x - 3
x : -2 .. 5
y : -4 .. 8
A = (1 ; -1)
titre : Parabole et droite
```
~~~

Les expressions utilisent `+ - * / ^`, les parenthèses et `sqrt`, `abs`, `exp`, `ln`, `log`, `sin`, `cos`, `tan`, `pi`, `e`. Séparateur décimal : le point.

## Cours

```json
"course": [
  { "id": "s1", "title": "Nombre dérivé", "content": "Texte en Markdown, avec $formules$ et encadrés." }
]
```

## Cartes à mémoriser

```json
"cards": [
  { "id": "c1", "front": "Dérivée de $x^n$", "back": "$n x^{n-1}$", "accept": ["nx^(n-1)", "n*x^(n-1)"], "hint": "L'exposant descend.", "note": "Valable pour tout entier $n \\geq 1$.", "topic": "Formules" }
]
```

| Champ | Rôle |
|---|---|
| `front`, `back` | **Obligatoires.** Recto (la question) et verso (la réponse). Courts : une notion par carte. |
| `accept` | Réponses acceptées au clavier. À fournir quand le verso contient une formule ; sinon un verso court est tapé tel quel. |
| `hint` | Indice affiché sur demande. |
| `note` | Complément montré avec la réponse (explication, exemple, moyen mnémotechnique). |
| `distractors` | Fausses réponses pour les QCM. Facultatif : par défaut, les versos des autres cartes servent de leurres. |
| `image` | Image du recto (voir Images). |
| `topic` | Thème : regroupe les cartes et permet de choisir ce qu'on révise. Mêmes intitulés que pour les exercices. |
| `reversible` | `false` si la carte n'a pas de sens du verso vers le recto. |

L'application organise elle-même les séances : présentation, QCM, saisie, puis révisions espacées (4 h, 12 h, 1 j, 3 j, 7 j, 16 j, 35 j, 90 j, 180 j).

## Exercices

Champs communs à tous les types :

| Champ | Rôle |
|---|---|
| `type` | **Obligatoire.** `mcq`, `true_false`, `numeric`, `text`, `multi`, `cloze`, `order`, `match` ou `open`. |
| `question` | Énoncé. Obligatoire, sauf pour `cloze`, `order` et `match` qui ont une consigne par défaut. |
| `explanation` | Correction détaillée, affichée après la réponse. Vivement recommandée. |
| `hint` | Indice court, en tête de l'aide. |
| `help` | Aide proposée pendant l'entraînement : formule, méthode, exemple… (voir « Aide pendant l'exercice »). |
| `topic` | Thème : sert aux filtres de l'entraînement et de l'examen, et au bilan par thème. |
| `difficulty` | `1` (facile), `2` ou `3` (difficile). |
| `points` | Barème de la question, `1` par défaut. |
| `image` | Image de l'énoncé (voir Images). |
| `section` | `id` de la partie de cours liée : proposée dans l'aide, et à revoir en cas d'erreur. |

### `mcq` : question à choix multiples

```json
{ "type": "mcq", "question": "Quelle est la dérivée de $x^3$ ?",
  "choices": [
    { "text": "$3x^2$", "correct": true },
    { "text": "$x^2$" },
    { "text": "$3x$", "feedback": "L'exposant doit baisser de 1." }
  ],
  "explanation": "On applique $(x^n)' = n x^{n-1}$." }
```

Marquez chaque bonne réponse par `"correct": true`. Plusieurs bonnes réponses donnent des cases à cocher. Un choix peut porter une `image`. L'ordre est mélangé, sauf si `"shuffle": false`.

### `true_false` : vrai ou faux

```json
{ "type": "true_false", "question": "La dérivée d'une fonction constante est nulle.", "answer": true }
```

### `numeric` : calcul

```json
{ "type": "numeric", "question": "Calculer $f'(2)$ pour $f(x) = 3x^2 - 4x$.", "answer": 8 }
```

| Champ | Rôle |
|---|---|
| `answer` | Nombre attendu, ou formule utilisant les `variables`. |
| `tolerance` | Écart accepté en valeur (`0.01`). |
| `tolerancePercent` | Écart accepté en pourcentage (`2`). |
| `unit` | Unité affichée à côté du champ (`"V"`, `"m/s"`). |
| `variables` | Valeurs tirées au hasard à chaque tentative. |

Avec des variables, l'énoncé change à chaque tentative :

```json
{ "type": "numeric",
  "question": "Un résistor de [[R]] Ω est traversé par un courant de [[I]] mA. Calculer la tension à ses bornes.",
  "variables": { "R": { "values": [100, 220, 470] }, "I": { "min": 10, "max": 50, "step": 5 } },
  "answer": "R * I / 1000", "unit": "V", "tolerancePercent": 1,
  "explanation": "$U = R \\times I = [[R]] \\times [[=I/1000]] = [[=R*I/1000]]$ V." }
```

Dans `question`, `explanation`, `hint` et l'aide (`help`) : `[[nom]]` affiche la valeur tirée, `[[=expression]]` un calcul, `[[=expression:2]]` un calcul arrondi à 2 décimales.

L'élève peut saisir `3,5`, `3.5`, `7/2`, `1,2e-3` ou `2^3`.

### `text` : réponse courte

```json
{ "type": "text", "question": "Quelle est l'unité de la résistance ?", "answers": ["ohm", "Ω", "ohms"] }
```

Majuscules, accents et espaces superflus sont ignorés, sauf avec `"caseSensitive": true` ou `"accentSensitive": true`.

### `multi` : plusieurs réponses à saisir

Un même énoncé (un montage, une figure, un tableau de mesures) demande plusieurs valeurs. Chaque réponse est corrigée à part et compte pour une part de la note.

```json
{ "type": "multi",
  "question": "Dans ce montage en série, le générateur délivre [[E]] V, avec $R_1$ = [[R1]] Ω et $R_2$ = [[R2]] Ω.",
  "image": "asset:montage",
  "variables": { "E": { "values": [6, 9, 12] }, "R1": { "values": [100, 220] }, "R2": { "values": [330, 470] } },
  "parts": [
    { "label": "Intensité du courant", "answer": "E / (R1 + R2) * 1000", "unit": "mA", "tolerancePercent": 2, "explanation": "$I = E / (R_1 + R_2)$, soit [[=E/(R1+R2)*1000:1]] mA." },
    { "label": "Tension aux bornes de $R_2$", "answer": "E * R2 / (R1 + R2)", "unit": "V", "tolerancePercent": 2 },
    { "label": "Nom de ce montage", "answers": ["pont diviseur", "diviseur de tension"] }
  ] }
```

Chaque élément de `parts` porte un `label` (ce qui est demandé) et la réponse attendue :

- pour un nombre : `answer` (un nombre, ou une formule utilisant les `variables`), avec `unit`, `tolerance` et `tolerancePercent` comme pour `numeric` ;
- pour un mot ou une expression : `answers`, la liste des réponses acceptées.

`explanation` (correction de cette réponse) et `points` (poids dans la note, `1` par défaut) sont facultatifs. Les `variables` sont communes à toutes les réponses ; `[[nom]]` et `[[=expression]]` s'emploient aussi dans les `label` et les `explanation` des réponses.

### `cloze` : texte à trous

```json
{ "type": "cloze", "text": "La dérivée de $x^2$ est {{2x|2*x}}. Si $f' > 0$, alors $f$ est {{croissante}}.", "mode": "bank", "distractors": ["décroissante", "x"] }
```

Chaque trou s'écrit `{{réponse}}`, ou `{{réponse|variante}}` pour accepter plusieurs réponses. `"mode": "type"` (saisie au clavier, par défaut) ou `"bank"` (mots à placer, avec des intrus dans `distractors`). Ne placez pas de trou à l'intérieur d'une formule.

### `order` : remise en ordre

```json
{ "type": "order", "question": "Remettre dans l'ordre les étapes d'une étude de variations.", "items": ["Calculer $f'(x)$", "Étudier le signe de $f'(x)$", "Dresser le tableau de variations"] }
```

Donnez les éléments **dans le bon ordre** : l'application les mélange.

### `match` : association

```json
{ "type": "match", "question": "Associer chaque grandeur à son unité.", "pairs": [["Tension", "volt"], ["Intensité", "ampère"], ["Résistance", "ohm"]] }
```

### `open` : question ouverte

```json
{ "type": "open", "question": "Expliquer pourquoi un voltmètre se branche en dérivation.",
  "modelAnswer": "Il mesure une différence d'état électrique entre deux points…",
  "criteria": ["Parle de deux points du circuit", "Mentionne la dérivation", "Justifie par la résistance élevée de l'appareil"] }
```

L'élève rédige, puis compare au corrigé et coche les `criteria` atteints : chacun compte pour une part de la note. `keywords` (liste) signale les mots-clés retrouvés.

## Aide pendant l'exercice

Pendant l'entraînement, le bouton « Aide » de chaque exercice propose l'aide prévue : l'élève ouvre seulement ce dont il a besoin. L'aide n'est pas proposée en examen.

```json
{ "type": "numeric",
  "question": "Une piste de [[L]] cm transporte une onde de [[f]] MHz, avec $v = 2 \\times 10^8$ m/s. Calculer le retard de phase, en degrés.",
  "variables": { "L": { "values": [5, 10] }, "f": { "values": [500, 1000] } },
  "answer": "L / 100 / (2e8 / (f * 1e6)) * 360", "unit": "°", "tolerancePercent": 1,
  "hint": "Commencez par la longueur d'onde.",
  "section": "s2",
  "help": [
    { "type": "formula", "title": "Longueur d'onde", "content": "$\\lambda = \\dfrac{v}{f}$" },
    { "type": "method", "content": "1. Calculer $\\lambda$ en mètres.\n2. Diviser la longueur de la piste par $\\lambda$ : nombre de longueurs d'onde.\n3. Multiplier par $360$°." },
    { "type": "example", "title": "Avec d'autres valeurs", "content": "Pour 30 cm à 100 MHz : $\\lambda = 2$ m, donc $0,3 / 2 \\times 360 = 54$°." },
    { "type": "warning", "content": "Convertir les centimètres en mètres et les MHz en Hz avant de calculer." }
  ] }
```

| `type` | Affiché | Contenu |
|---|---|---|
| `formula` | Formule | Rappel d'une formule utile. |
| `reminder` | Rappel de cours | Définition, propriété, théorème. |
| `method` | Méthode | Démarche en étapes. |
| `example` | Exemple | Exemple traité, avec d'autres valeurs que l'énoncé. |
| `tip` | Astuce | Conseil, raccourci. |
| `warning` | Piège à éviter | Erreur fréquente. |

`content` est obligatoire (Markdown et formules), `title` est facultatif. Un élément peut aussi être un simple texte : c'est alors une astuce. Les variables `[[nom]]` et `[[=expression]]` s'emploient dans l'aide comme dans l'énoncé.

L'aide guide sans donner la réponse : préférez un exemple avec d'autres valeurs au calcul de l'exercice lui-même. L'aide affiche aussi l'indice (`hint`) et propose de relire la partie du cours liée (`section`).

## Examen

```json
"exam": { "questions": 10, "duration": 15, "passingScore": 50, "scale": 20 }
```

Nombre de questions tirées au hasard parmi les exercices, durée en minutes, seuil de réussite en pourcentage, barème de la note. Tous les champs sont facultatifs.

## Images

Une image est soit un nom d'`assets`, soit du code SVG, soit une image `data:`. Une adresse `https://` est acceptée mais déconseillée : elle demande une connexion et ne s'affiche pas quand l'application est ouverte dans Claude. Préférez les schémas **SVG** rangés dans `assets`, qui voyagent avec le module :

```json
"assets": { "circuit": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 200 120\">…</svg>" },
"exercises": [ { "type": "mcq", "question": "Comment sont branchés les deux résistors ?", "image": { "src": "asset:circuit", "alt": "Circuit avec un générateur et deux résistors" }, "choices": [ { "text": "En série", "correct": true }, { "text": "En dérivation" } ] } ]
```

Un champ `image` accepte `"asset:nom"` ou `{ "src": "asset:nom", "alt": "description", "caption": "légende" }`. Dessinez les SVG avec des traits sombres sur fond transparent : ils sont affichés sur fond blanc.

## Pour un JSON valide

- Guillemets doubles partout, pas de virgule après le dernier élément, pas de commentaire.
- Antislashs doublés dans les formules : `\\frac`, `\\times`, `\\sqrt`.
- Retours à la ligne dans un texte : `\n`.
- Un module peut être partiel : pour compléter un module existant, fournissez un objet de même `id` qui ne contient que les nouveaux éléments, puis choisissez « Fusionner » à l'import.
- Pour ajouter de l'aide à des exercices existants, chaque exercice du module partiel ne contient que son `id` et `help` : `{ "id": "q3", "help": [ … ] }`. À l'import, « Fusionner » ajoute cette aide aux exercices de même `id`, sans rien changer d'autre.
