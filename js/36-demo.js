/* Généré depuis src/demo/*.json : modules de démonstration */
(function (A) { A.DEMO = [
 {
  "format": "ardoise-module",
  "version": 1,
  "id": "maths-derivation",
  "title": "Dérivation",
  "subject": "Mathématiques",
  "level": "Première",
  "description": "Nombre dérivé, tangente, dérivées usuelles et étude des variations d'une fonction.",
  "icon": "∂",
  "color": "bleu",
  "lang": "fr",
  "author": "Ardoise",
  "course": [
   {
    "id": "s1",
    "title": "Taux de variation et nombre dérivé",
    "content": "Le compteur d'une voiture indique une vitesse *à un instant précis*. Le nombre dérivé joue ce rôle pour une fonction : il mesure sa vitesse de variation en un point.\n\n## Taux de variation\n\n> [!definition] Taux de variation\n> Soit $f$ une fonction définie sur un intervalle $I$, et $a$, $b$ deux nombres distincts de $I$. Le **taux de variation** de $f$ entre $a$ et $b$ est :\n> $$\\tau = \\frac{f(b) - f(a)}{b - a}$$\n\nC'est le coefficient directeur de la droite qui passe par les points de la courbe d'abscisses $a$ et $b$ (une *sécante*).\n\n> [!exemple]\n> Pour $f(x) = x^2$, entre $1$ et $3$ : $\\tau = \\dfrac{9 - 1}{3 - 1} = 4$.\n\n## Nombre dérivé\n\nOn rapproche $b$ de $a$ en posant $b = a + h$, avec $h$ de plus en plus proche de $0$.\n\n> [!definition] Nombre dérivé\n> Si le taux de variation $\\dfrac{f(a+h) - f(a)}{h}$ tend vers un nombre réel quand $h$ tend vers $0$, on dit que $f$ est **dérivable en $a$**. Ce nombre est le **nombre dérivé** de $f$ en $a$, noté $f'(a)$ :\n> $$f'(a) = \\lim_{h \\to 0} \\frac{f(a+h) - f(a)}{h}$$\n\n> [!exemple] Calcul à la main\n> Pour $f(x) = x^2$ et $a = 1$ :\n> $$\\frac{f(1+h) - f(1)}{h} = \\frac{(1+h)^2 - 1}{h} = \\frac{2h + h^2}{h} = 2 + h$$\n> Quand $h$ tend vers $0$, $2 + h$ tend vers $2$. Donc $f'(1) = 2$."
   },
   {
    "id": "s2",
    "title": "Tangente à une courbe",
    "content": "> [!definition] Tangente\n> Si $f$ est dérivable en $a$, la **tangente** à la courbe de $f$ au point $A(a ; f(a))$ est la droite qui passe par $A$ et dont le coefficient directeur est $f'(a)$.\n\n> [!formule] Équation de la tangente\n> $$y = f'(a)(x - a) + f(a)$$\n\n```graph\nf(x) = x^2\nT(x) = 2*x - 1\nx : -1.5 .. 3\ny : -2 .. 6\nA = (1 ; 1)\ntitre : La parabole d'équation y = x² et sa tangente au point A\n```\n\n> [!exemple]\n> Pour $f(x) = x^2$ en $a = 1$ : $f(1) = 1$ et $f'(1) = 2$, donc $y = 2(x - 1) + 1$, soit $y = 2x - 1$.\n\n> [!methode] Lire un nombre dérivé sur un graphique\n> 1. Repérer la tangente au point d'abscisse $a$.\n> 2. Choisir deux points de cette droite dont les coordonnées se lisent bien.\n> 3. Calculer son coefficient directeur $\\dfrac{\\Delta y}{\\Delta x}$ : c'est $f'(a)$.\n\n> [!attention]\n> Une tangente horizontale signifie que $f'(a) = 0$, pas que $f(a) = 0$."
   },
   {
    "id": "s3",
    "title": "Dérivées usuelles et opérations",
    "content": "Calculer une limite à chaque fois serait long. On retient les dérivées des fonctions de référence, puis les règles qui permettent de les combiner.\n\n## Fonctions de référence\n\n| Fonction $f(x)$ | Dérivée $f'(x)$ | Dérivable sur |\n|---|---|---|\n| $k$ (constante) | $0$ | $\\mathbb{R}$ |\n| $x$ | $1$ | $\\mathbb{R}$ |\n| $x^2$ | $2x$ | $\\mathbb{R}$ |\n| $x^n$ ($n$ entier, $n \\geq 1$) | $n x^{n-1}$ | $\\mathbb{R}$ |\n| $\\dfrac{1}{x}$ | $-\\dfrac{1}{x^2}$ | $]-\\infty ; 0[$ et $]0 ; +\\infty[$ |\n| $\\sqrt{x}$ | $\\dfrac{1}{2\\sqrt{x}}$ | $]0 ; +\\infty[$ |\n| $e^x$ | $e^x$ | $\\mathbb{R}$ |\n\n## Opérations\n\nSoit $u$ et $v$ deux fonctions dérivables sur un intervalle $I$, et $k$ un nombre réel.\n\n| Fonction | Dérivée |\n|---|---|\n| $u + v$ | $u' + v'$ |\n| $k \\times u$ | $k \\times u'$ |\n| $u \\times v$ | $u'v + uv'$ |\n| $\\dfrac{1}{v}$, avec $v \\neq 0$ | $-\\dfrac{v'}{v^2}$ |\n| $\\dfrac{u}{v}$, avec $v \\neq 0$ | $\\dfrac{u'v - uv'}{v^2}$ |\n\n> [!attention] Erreur classique\n> La dérivée d'un produit **n'est pas** le produit des dérivées : $(uv)' \\neq u'v'$.\n\n> [!exemple] Un polynôme\n> $f(x) = 3x^2 - 4x + 1$ donne $f'(x) = 3 \\times 2x - 4 \\times 1 + 0 = 6x - 4$.\n\n> [!exemple] Un produit\n> $f(x) = (2x + 1)(x - 3)$. On pose $u(x) = 2x + 1$ et $v(x) = x - 3$, donc $u'(x) = 2$ et $v'(x) = 1$.\n> $$f'(x) = 2(x - 3) + (2x + 1) \\times 1 = 4x - 5$$\n\n> [!exemple] Un quotient\n> $f(x) = \\dfrac{x + 1}{x - 1}$ pour $x \\neq 1$. Avec $u(x) = x + 1$ et $v(x) = x - 1$ :\n> $$f'(x) = \\frac{1 \\times (x - 1) - (x + 1) \\times 1}{(x - 1)^2} = \\frac{-2}{(x - 1)^2}$$"
   },
   {
    "id": "s4",
    "title": "Dérivée et variations",
    "content": "Le signe de la dérivée donne le sens de variation de la fonction : c'est la grande utilité de la dérivation.\n\n> [!theoreme] Signe de la dérivée et variations\n> Soit $f$ une fonction dérivable sur un intervalle $I$.\n> - Si $f'(x) > 0$ pour tout $x$ de $I$, alors $f$ est **strictement croissante** sur $I$.\n> - Si $f'(x) < 0$ pour tout $x$ de $I$, alors $f$ est **strictement décroissante** sur $I$.\n> - Si $f'(x) = 0$ pour tout $x$ de $I$, alors $f$ est **constante** sur $I$.\n\n> [!propriete] Extremum local\n> Si $f'$ s'annule en $a$ **en changeant de signe**, alors $f$ admet un extremum local en $a$ : un maximum si $f'$ passe du positif au négatif, un minimum dans le cas contraire.\n\n> [!methode] Étudier les variations d'une fonction\n> 1. Calculer $f'(x)$.\n> 2. Étudier le signe de $f'(x)$ : factoriser, résoudre $f'(x) = 0$.\n> 3. Dresser le tableau de variations.\n> 4. Conclure, en calculant les valeurs aux extremums.\n\n## Un exemple complet\n\nSoit $f(x) = x^3 - 3x$. Sa dérivée est $f'(x) = 3x^2 - 3 = 3(x - 1)(x + 1)$. Elle s'annule en $-1$ et en $1$ ; elle est positive à l'extérieur de ces deux valeurs, négative entre elles.\n\n| $x$ | $-\\infty$ | | $-1$ | | $1$ | | $+\\infty$ |\n|---|---|---|---|---|---|---|---|\n| Signe de $f'(x)$ | | $+$ | $0$ | $-$ | $0$ | $+$ | |\n| Variations de $f$ | | croissante | $2$ | décroissante | $-2$ | croissante | |\n\n$f$ admet un maximum local $f(-1) = 2$ et un minimum local $f(1) = -2$.\n\n```graph\nf(x) = x^3 - 3*x\nx : -2.5 .. 2.5\ny : -4 .. 4\nM = (-1 ; 2)\nm = (1 ; -2)\ntitre : La courbe de f, avec son maximum local M et son minimum local m\n```\n\n> [!attention]\n> $f'(a) = 0$ ne suffit pas pour avoir un extremum. Pour $f(x) = x^3$, on a $f'(0) = 0$, mais $f'$ ne change pas de signe : $f$ reste croissante."
   }
  ],
  "cards": [
   {
    "id": "c1",
    "front": "Dérivée de $x^n$ (avec $n \\geq 1$)",
    "back": "$n x^{n-1}$",
    "accept": [
     "nx^(n-1)",
     "n*x^(n-1)"
    ],
    "hint": "L'exposant descend devant, puis baisse de 1.",
    "topic": "Dérivées usuelles"
   },
   {
    "id": "c2",
    "front": "Dérivée de $\\dfrac{1}{x}$",
    "back": "$-\\dfrac{1}{x^2}$",
    "accept": [
     "-1/x^2",
     "-1/x²"
    ],
    "topic": "Dérivées usuelles"
   },
   {
    "id": "c3",
    "front": "Dérivée de $\\sqrt{x}$",
    "back": "$\\dfrac{1}{2\\sqrt{x}}$",
    "accept": [
     "1/(2sqrt(x))",
     "1/(2√x)",
     "1/2√x"
    ],
    "note": "Valable pour $x > 0$ seulement.",
    "topic": "Dérivées usuelles"
   },
   {
    "id": "c4",
    "front": "Dérivée de $e^x$",
    "back": "$e^x$",
    "accept": [
     "e^x",
     "exp(x)"
    ],
    "note": "La fonction exponentielle est sa propre dérivée.",
    "topic": "Dérivées usuelles"
   },
   {
    "id": "c5",
    "front": "Dérivée d'une fonction constante $k$",
    "back": "$0$",
    "accept": [
     "0",
     "zéro"
    ],
    "topic": "Dérivées usuelles"
   },
   {
    "id": "c6",
    "front": "Dérivée de $k \\times u$, où $k$ est une constante",
    "back": "$k \\times u'$",
    "accept": [
     "ku'",
     "k*u'",
     "k u'"
    ],
    "topic": "Opérations"
   },
   {
    "id": "c7",
    "front": "Dérivée d'un produit $u \\times v$",
    "back": "$u'v + uv'$",
    "accept": [
     "u'v+uv'",
     "uv'+u'v"
    ],
    "hint": "Deux termes : on dérive chaque facteur à son tour.",
    "topic": "Opérations"
   },
   {
    "id": "c8",
    "front": "Dérivée d'un quotient $\\dfrac{u}{v}$",
    "back": "$\\dfrac{u'v - uv'}{v^2}$",
    "accept": [
     "(u'v-uv')/v^2",
     "(u'v-uv')/v²"
    ],
    "topic": "Opérations"
   },
   {
    "id": "c9",
    "front": "Dérivée de $\\dfrac{1}{v}$",
    "back": "$-\\dfrac{v'}{v^2}$",
    "accept": [
     "-v'/v^2",
     "-v'/v²"
    ],
    "topic": "Opérations"
   },
   {
    "id": "c10",
    "front": "Taux de variation de $f$ entre $a$ et $b$",
    "back": "$\\dfrac{f(b) - f(a)}{b - a}$",
    "accept": [
     "(f(b)-f(a))/(b-a)"
    ],
    "topic": "Nombre dérivé"
   },
   {
    "id": "c11",
    "front": "Définition du nombre dérivé $f'(a)$",
    "back": "$\\displaystyle\\lim_{h \\to 0} \\dfrac{f(a+h) - f(a)}{h}$",
    "note": "C'est la limite du taux de variation quand $h$ tend vers $0$.",
    "topic": "Nombre dérivé",
    "reversible": false
   },
   {
    "id": "c12",
    "front": "Que représente graphiquement $f'(a)$ ?",
    "back": "Le coefficient directeur de la tangente",
    "accept": [
     "coefficient directeur de la tangente",
     "le coefficient directeur de la tangente",
     "pente de la tangente",
     "la pente de la tangente"
    ],
    "topic": "Tangente"
   },
   {
    "id": "c13",
    "front": "Équation de la tangente à la courbe de $f$ au point d'abscisse $a$",
    "back": "$y = f'(a)(x - a) + f(a)$",
    "accept": [
     "y=f'(a)(x-a)+f(a)"
    ],
    "topic": "Tangente"
   },
   {
    "id": "c14",
    "front": "Si $f'(x) > 0$ sur un intervalle, alors $f$ y est…",
    "back": "strictement croissante",
    "accept": [
     "croissante"
    ],
    "topic": "Variations"
   },
   {
    "id": "c15",
    "front": "Si $f'(x) < 0$ sur un intervalle, alors $f$ y est…",
    "back": "strictement décroissante",
    "accept": [
     "décroissante"
    ],
    "topic": "Variations"
   },
   {
    "id": "c16",
    "front": "À quelle condition $f$ admet-elle un extremum local en $a$ ?",
    "back": "$f'$ s'annule en $a$ en changeant de signe",
    "note": "L'annulation seule ne suffit pas : pensez à $x^3$ en $0$.",
    "topic": "Variations",
    "reversible": false
   }
  ],
  "exercises": [
   {
    "id": "q1",
    "type": "mcq",
    "topic": "Dérivées usuelles",
    "difficulty": 1,
    "section": "s3",
    "question": "Quelle est la dérivée de $f(x) = x^3$ ?",
    "choices": [
     {
      "text": "$3x^2$",
      "correct": true
     },
     {
      "text": "$x^2$"
     },
     {
      "text": "$3x$",
      "feedback": "L'exposant baisse de 1 : il reste $x^2$, pas $x$."
     },
     {
      "text": "$3x^3$"
     }
    ],
    "explanation": "On applique $(x^n)' = n x^{n-1}$ avec $n = 3$ : $f'(x) = 3x^2$.",
    "help": [
     {
      "type": "formula",
      "title": "Dérivée d'une puissance",
      "content": "$(x^n)' = n\\,x^{n-1}$"
     },
     {
      "type": "example",
      "content": "Pour $x^5$ : l'exposant $5$ descend devant et baisse de $1$, d'où $5x^4$."
     }
    ]
   },
   {
    "id": "q2",
    "type": "mcq",
    "topic": "Dérivées usuelles",
    "difficulty": 2,
    "section": "s3",
    "question": "Parmi ces fonctions, lesquelles ont pour dérivée $2x$ ?",
    "choices": [
     {
      "text": "$x^2$",
      "correct": true
     },
     {
      "text": "$x^2 + 5$",
      "correct": true
     },
     {
      "text": "$x^2 - 1$",
      "correct": true
     },
     {
      "text": "$2x^2$"
     },
     {
      "text": "$x^2 + x$"
     }
    ],
    "explanation": "Ajouter une constante ne change pas la dérivée, puisque la dérivée d'une constante est nulle. En revanche $(2x^2)' = 4x$ et $(x^2 + x)' = 2x + 1$.",
    "help": [
     {
      "type": "reminder",
      "title": "Constantes et sommes",
      "content": "La dérivée d'une constante est nulle : $(k)' = 0$. Et $(u + v)' = u' + v'$."
     },
     {
      "type": "method",
      "content": "Dérivez chaque proposition, puis comparez le résultat à $2x$."
     }
    ]
   },
   {
    "id": "q3",
    "type": "true_false",
    "topic": "Opérations",
    "difficulty": 1,
    "section": "s3",
    "question": "La dérivée d'un produit est le produit des dérivées : $(uv)' = u'v'$.",
    "answer": false,
    "explanation": "La bonne formule est $(uv)' = u'v + uv'$. Contre-exemple : avec $u(x) = v(x) = x$, on a $(x^2)' = 2x$, alors que $u'v' = 1$.",
    "help": [
     {
      "type": "method",
      "content": "Pour juger une formule générale, testez-la sur un cas simple dont vous connaissez la dérivée, par exemple $u(x) = v(x) = x$."
     }
    ]
   },
   {
    "id": "q4",
    "type": "true_false",
    "topic": "Variations",
    "difficulty": 1,
    "section": "s4",
    "question": "Si $f'(x) > 0$ pour tout $x$ d'un intervalle $I$, alors $f$ est strictement croissante sur $I$.",
    "answer": true,
    "explanation": "C'est le théorème qui relie le signe de la dérivée au sens de variation."
   },
   {
    "id": "q5",
    "type": "numeric",
    "topic": "Dérivées usuelles",
    "difficulty": 1,
    "section": "s3",
    "question": "Soit $f(x) = 3x^2 - 4x + 1$. Calculer $f'(2)$.",
    "answer": 8,
    "hint": "Commencez par l'expression de $f'(x)$.",
    "explanation": "$f'(x) = 6x - 4$, donc $f'(2) = 6 \\times 2 - 4 = 8$.",
    "help": [
     {
      "type": "formula",
      "title": "Dérivées usuelles",
      "content": "$(x^2)' = 2x$, $\\quad (x)' = 1$, $\\quad (k)' = 0$, $\\quad (k\\,u)' = k\\,u'$"
     },
     {
      "type": "method",
      "content": "1. Dérivez terme à terme.\n2. Remplacez $x$ par la valeur demandée dans $f'(x)$."
     },
     {
      "type": "warning",
      "content": "On demande $f'(2)$, pas $f(2)$ : remplacez $x$ dans l'expression de la dérivée."
     }
    ]
   },
   {
    "id": "q6",
    "type": "numeric",
    "topic": "Dérivées usuelles",
    "difficulty": 2,
    "section": "s3",
    "question": "Soit $f(x) = [[a]]x^2 + [[b]]x$. Calculer $f'([[c]])$.",
    "variables": {
     "a": {
      "min": 2,
      "max": 6,
      "step": 1
     },
     "b": {
      "min": 1,
      "max": 9,
      "step": 1
     },
     "c": {
      "min": 1,
      "max": 4,
      "step": 1
     }
    },
    "answer": "2*a*c + b",
    "explanation": "$f'(x) = [[=2*a]]x + [[b]]$, donc $f'([[c]]) = [[=2*a]] \\times [[c]] + [[b]] = [[=2*a*c+b]]$.",
    "help": [
     {
      "type": "formula",
      "title": "Dérivées usuelles",
      "content": "$(x^2)' = 2x$, $\\quad (x)' = 1$, $\\quad (k\\,u)' = k\\,u'$"
     },
     {
      "type": "example",
      "title": "Avec d'autres valeurs",
      "content": "Pour $f(x) = 7x^2 + 3x$ : $f'(x) = 14x + 3$, donc $f'(2) = 14 \\times 2 + 3 = 31$."
     }
    ]
   },
   {
    "id": "q7",
    "type": "mcq",
    "topic": "Tangente",
    "difficulty": 2,
    "section": "s2",
    "question": "La droite $T$ est la tangente à la courbe $C$ de la fonction $f$ au point $A$ d'abscisse $1$. Elle passe aussi par le point $B(2 ; 3)$. Que vaut $f'(1)$ ?",
    "image": {
     "src": "asset:tangente",
     "alt": "Une courbe C et sa tangente T au point A(1 ; 1), qui passe aussi par B(2 ; 3)"
    },
    "choices": [
     {
      "text": "$2$",
      "correct": true
     },
     {
      "text": "$1$",
      "feedback": "C'est $f(1)$, l'ordonnée de $A$, pas le nombre dérivé."
     },
     {
      "text": "$3$"
     },
     {
      "text": "$\\dfrac{1}{2}$",
      "feedback": "Attention au sens du quotient : $\\Delta y$ sur $\\Delta x$."
     }
    ],
    "explanation": "$f'(1)$ est le coefficient directeur de la tangente en $A$. Entre $A(1 ; 1)$ et $B(2 ; 3)$ : $\\dfrac{3 - 1}{2 - 1} = 2$.",
    "help": [
     {
      "type": "reminder",
      "title": "Nombre dérivé et tangente",
      "content": "$f'(a)$ est le coefficient directeur de la tangente à la courbe au point d'abscisse $a$."
     },
     {
      "type": "formula",
      "title": "Coefficient directeur",
      "content": "Pour une droite qui passe par $A(x_A ; y_A)$ et $B(x_B ; y_B)$ : $m = \\dfrac{y_B - y_A}{x_B - x_A}$"
     },
     {
      "type": "warning",
      "content": "L'ordonnée $f(1)$ du point $A$ n'est pas le nombre dérivé."
     }
    ]
   },
   {
    "id": "q8",
    "type": "numeric",
    "topic": "Tangente",
    "difficulty": 2,
    "section": "s2",
    "question": "Quel est le coefficient directeur de la tangente à la courbe de $f(x) = x^3$ au point d'abscisse $-1$ ?",
    "answer": 3,
    "explanation": "$f'(x) = 3x^2$, donc $f'(-1) = 3 \\times (-1)^2 = 3$.",
    "help": [
     {
      "type": "reminder",
      "content": "Le coefficient directeur de la tangente au point d'abscisse $a$ est $f'(a)$."
     },
     {
      "type": "warning",
      "content": "Un carré est toujours positif : $(-2)^2 = 4$, alors que $-2^2 = -4$."
     }
    ]
   },
   {
    "id": "q9",
    "type": "mcq",
    "topic": "Tangente",
    "difficulty": 2,
    "section": "s2",
    "question": "Quelle est l'équation de la tangente à la courbe de $f(x) = x^2$ au point d'abscisse $1$ ?",
    "choices": [
     {
      "text": "$y = 2x - 1$",
      "correct": true
     },
     {
      "text": "$y = 2x + 1$"
     },
     {
      "text": "$y = x + 1$"
     },
     {
      "text": "$y = 2x$"
     }
    ],
    "explanation": "$f(1) = 1$ et $f'(1) = 2$. Donc $y = f'(1)(x - 1) + f(1) = 2(x - 1) + 1 = 2x - 1$.",
    "help": [
     {
      "type": "formula",
      "title": "Équation de la tangente",
      "content": "$y = f'(a)(x - a) + f(a)$"
     },
     {
      "type": "method",
      "content": "1. Calculez $f(a)$.\n2. Calculez $f'(x)$, puis $f'(a)$.\n3. Remplacez dans la formule, puis développez."
     },
     {
      "type": "example",
      "title": "Avec d'autres valeurs",
      "content": "Pour $f(x) = x^2$ en $a = 3$ : $f(3) = 9$ et $f'(3) = 6$, d'où $y = 6(x - 3) + 9 = 6x - 9$."
     }
    ]
   },
   {
    "id": "q10",
    "type": "mcq",
    "topic": "Opérations",
    "difficulty": 2,
    "section": "s3",
    "question": "Soit $f(x) = (2x + 1)(x - 3)$. Quelle est l'expression de $f'(x)$ ?",
    "choices": [
     {
      "text": "$4x - 5$",
      "correct": true
     },
     {
      "text": "$2$",
      "feedback": "C'est $u'v'$, le piège classique."
     },
     {
      "text": "$4x + 5$"
     },
     {
      "text": "$2x - 5$"
     }
    ],
    "explanation": "Avec $u = 2x + 1$ et $v = x - 3$ : $f'(x) = u'v + uv' = 2(x - 3) + (2x + 1) = 4x - 5$.",
    "help": [
     {
      "type": "formula",
      "title": "Dérivée d'un produit",
      "content": "$(uv)' = u'v + uv'$"
     },
     {
      "type": "method",
      "content": "1. Posez $u(x) = 2x + 1$ et $v(x) = x - 3$.\n2. Calculez $u'(x)$ et $v'(x)$.\n3. Remplacez dans $u'v + uv'$, puis réduisez."
     },
     {
      "type": "warning",
      "content": "La dérivée d'un produit n'est pas le produit des dérivées : $(uv)' \\neq u'v'$."
     }
    ]
   },
   {
    "id": "q11",
    "type": "mcq",
    "topic": "Opérations",
    "difficulty": 3,
    "section": "s3",
    "question": "Soit $f(x) = \\dfrac{x + 1}{x - 1}$ pour $x \\neq 1$. Quelle est l'expression de $f'(x)$ ?",
    "choices": [
     {
      "text": "$\\dfrac{-2}{(x - 1)^2}$",
      "correct": true
     },
     {
      "text": "$\\dfrac{2}{(x - 1)^2}$",
      "feedback": "Attention à l'ordre : $u'v - uv'$."
     },
     {
      "text": "$1$"
     },
     {
      "text": "$\\dfrac{2x}{(x - 1)^2}$"
     }
    ],
    "explanation": "$f'(x) = \\dfrac{u'v - uv'}{v^2} = \\dfrac{(x - 1) - (x + 1)}{(x - 1)^2} = \\dfrac{-2}{(x - 1)^2}$.",
    "help": [
     {
      "type": "formula",
      "title": "Dérivée d'un quotient",
      "content": "$\\left(\\dfrac{u}{v}\\right)' = \\dfrac{u'v - uv'}{v^2}$"
     },
     {
      "type": "warning",
      "content": "L'ordre compte au numérateur : $u'v - uv'$, et non $uv' - u'v$."
     }
    ]
   },
   {
    "id": "q12",
    "type": "text",
    "topic": "Tangente",
    "difficulty": 1,
    "section": "s2",
    "question": "Comment appelle-t-on la droite qui passe par le point $A(a ; f(a))$ de la courbe et dont le coefficient directeur est $f'(a)$ ?",
    "answers": [
     "tangente",
     "la tangente",
     "tangente à la courbe",
     "la tangente à la courbe"
    ],
    "explanation": "C'est la tangente à la courbe de $f$ au point d'abscisse $a$."
   },
   {
    "id": "q13",
    "type": "cloze",
    "topic": "Variations",
    "difficulty": 1,
    "section": "s4",
    "mode": "bank",
    "text": "Si $f'$ est {{positive}} sur un intervalle, alors $f$ y est {{croissante}}. Si $f'$ s'annule en $a$ en changeant de {{signe}}, alors $f$ admet un {{extremum}} local en $a$.",
    "distractors": [
     "négative",
     "décroissante",
     "valeur"
    ],
    "explanation": "Le signe de la dérivée donne le sens de variation ; un changement de signe de la dérivée signale un extremum local."
   },
   {
    "id": "q14",
    "type": "cloze",
    "topic": "Dérivées usuelles",
    "difficulty": 2,
    "section": "s3",
    "text": "La dérivée de $7x$ est {{7}}. La dérivée de $x^2 + 3$ en $x = 4$ vaut {{8}}. La fonction racine carrée est dérivable pour $x$ strictement {{positif|positifs|supérieur à 0}}.",
    "explanation": "$(7x)' = 7$ ; $(x^2 + 3)' = 2x$, qui vaut $8$ en $4$ ; $\\sqrt{x}$ n'est pas dérivable en $0$."
   },
   {
    "id": "q15",
    "type": "order",
    "topic": "Variations",
    "difficulty": 1,
    "section": "s4",
    "question": "Remettre dans l'ordre les étapes de l'étude des variations d'une fonction.",
    "items": [
     "Calculer $f'(x)$",
     "Étudier le signe de $f'(x)$",
     "Dresser le tableau de variations",
     "Conclure sur les extremums"
    ]
   },
   {
    "id": "q16",
    "type": "match",
    "topic": "Dérivées usuelles",
    "difficulty": 1,
    "section": "s3",
    "question": "Associer chaque fonction à sa dérivée.",
    "pairs": [
     [
      "$x^2$",
      "$2x$"
     ],
     [
      "$\\dfrac{1}{x}$",
      "$-\\dfrac{1}{x^2}$"
     ],
     [
      "$\\sqrt{x}$",
      "$\\dfrac{1}{2\\sqrt{x}}$"
     ],
     [
      "$e^x$",
      "$e^x$"
     ],
     [
      "$5x$",
      "$5$"
     ]
    ]
   },
   {
    "id": "q17",
    "type": "numeric",
    "topic": "Variations",
    "difficulty": 3,
    "section": "s4",
    "question": "La fonction $f(x) = x^2 - 6x + 5$ admet un minimum. Pour quelle valeur de $x$ est-il atteint ?",
    "answer": 3,
    "explanation": "$f'(x) = 2x - 6$ s'annule en $x = 3$, en passant du négatif au positif : $f$ admet un minimum en $3$, qui vaut $f(3) = -4$.",
    "help": [
     {
      "type": "method",
      "title": "Trouver un extremum",
      "content": "1. Calculez $f'(x)$.\n2. Résolvez $f'(x) = 0$.\n3. Vérifiez que $f'$ change de signe : du négatif au positif pour un minimum."
     },
     {
      "type": "example",
      "title": "Avec d'autres valeurs",
      "content": "Pour $g(x) = x^2 - 4x$ : $g'(x) = 2x - 4$ s'annule en $x = 2$, où $g$ atteint son minimum $g(2) = -4$."
     }
    ]
   },
   {
    "id": "q18",
    "type": "true_false",
    "topic": "Variations",
    "difficulty": 2,
    "section": "s4",
    "question": "Si $f'(a) = 0$, alors $f$ admet forcément un extremum local en $a$.",
    "answer": false,
    "explanation": "Il faut en plus que $f'$ change de signe en $a$. Pour $f(x) = x^3$, $f'(0) = 0$ mais $f$ est croissante sur $\\mathbb{R}$ : pas d'extremum.",
    "help": [
     {
      "type": "method",
      "content": "Pour réfuter une affirmation générale, un seul contre-exemple suffit : essayez les fonctions de référence ($x^2$, $x^3$…) en $0$."
     }
    ]
   },
   {
    "id": "q19",
    "type": "open",
    "topic": "Variations",
    "difficulty": 3,
    "points": 2,
    "section": "s4",
    "question": "Étudier les variations de la fonction $f$ définie sur $\\mathbb{R}$ par $f(x) = x^3 - 3x$, et préciser ses extremums locaux.",
    "modelAnswer": "$f$ est dérivable sur $\\mathbb{R}$ et $f'(x) = 3x^2 - 3 = 3(x - 1)(x + 1)$.\n\n$f'(x) = 0$ pour $x = -1$ ou $x = 1$. Le trinôme $3x^2 - 3$ est positif à l'extérieur de ses racines et négatif entre elles.\n\nDonc $f$ est croissante sur $]-\\infty ; -1]$, décroissante sur $[-1 ; 1]$ et croissante sur $[1 ; +\\infty[$.\n\nElle admet un maximum local $f(-1) = 2$ et un minimum local $f(1) = -2$.",
    "criteria": [
     "Dérivée correcte : $f'(x) = 3x^2 - 3$",
     "Valeurs où la dérivée s'annule : $-1$ et $1$",
     "Signe de $f'$ : positif, négatif, puis positif",
     "Variations : croissante, décroissante, puis croissante",
     "Extremums : maximum $2$ en $-1$, minimum $-2$ en $1$"
    ],
    "keywords": [
     "dérivée",
     "signe",
     "croissante",
     "décroissante",
     "maximum",
     "minimum"
    ],
    "help": [
     {
      "type": "method",
      "title": "Étude des variations",
      "content": "1. Calculez $f'(x)$ et factorisez-la.\n2. Cherchez où elle s'annule.\n3. Dressez le tableau de signes de $f'(x)$.\n4. Déduisez-en les variations et les extremums."
     },
     {
      "type": "reminder",
      "title": "Signe d'un trinôme",
      "content": "$ax^2 + bx + c$ est du signe de $a$ à l'extérieur de ses racines, et du signe contraire entre elles."
     },
     {
      "type": "tip",
      "content": "$3x^2 - 3 = 3(x^2 - 1)$, et $a^2 - b^2 = (a - b)(a + b)$."
     }
    ]
   },
   {
    "id": "q20",
    "type": "multi",
    "topic": "Variations",
    "difficulty": 2,
    "points": 2,
    "section": "s4",
    "question": "Soit la fonction $f$ définie sur $\\mathbb{R}$ par $f(x) = x^2 - [[b]]x + [[c]]$.",
    "variables": {
     "b": {
      "values": [
       2,
       4,
       6,
       8
      ]
     },
     "c": {
      "min": 1,
      "max": 9,
      "step": 1
     }
    },
    "parts": [
     {
      "label": "Nombre dérivé $f'(0)$",
      "answer": "-b",
      "explanation": "$f'(x) = 2x - [[b]]$, donc $f'(0) = [[=-b]]$."
     },
     {
      "label": "Valeur de $x$ où $f'$ s'annule",
      "answer": "b / 2",
      "explanation": "$2x - [[b]] = 0$ pour $x = [[=b/2]]$."
     },
     {
      "label": "Minimum de $f$",
      "answer": "c - b * b / 4",
      "explanation": "C'est $f([[=b/2]]) = [[=c-b*b/4]]$."
     },
     {
      "label": "Sens de variation de $f$ après cette valeur",
      "answers": [
       "croissante",
       "strictement croissante"
      ]
     }
    ],
    "hint": "Commencez par calculer $f'(x)$.",
    "explanation": "La dérivée $f'(x) = 2x - [[b]]$ est négative avant $[[=b/2]]$ et positive après : $f$ décroît, puis croît, avec un minimum en $[[=b/2]]$.",
    "help": [
     {
      "type": "formula",
      "title": "Dérivées usuelles",
      "content": "$(x^2)' = 2x$, $\\quad (kx)' = k$, $\\quad (c)' = 0$"
     },
     {
      "type": "method",
      "content": "1. Calculez $f'(x)$, puis $f'(0)$.\n2. Résolvez $f'(x) = 0$.\n3. Le minimum est la valeur de $f$ en ce point.\n4. Après ce point, regardez le signe de $f'(x)$."
     },
     {
      "type": "example",
      "title": "Avec d'autres valeurs",
      "content": "Pour $g(x) = x^2 - 10x + 30$ : $g'(x) = 2x - 10$ s'annule en $5$, et le minimum vaut $g(5) = 25 - 50 + 30 = 5$."
     }
    ]
   }
  ],
  "exam": {
   "questions": 10,
   "duration": 15,
   "passingScore": 50,
   "scale": 20
  },
  "assets": {
   "tangente": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 300 290\" width=\"300\" height=\"290\" font-family=\"Arial, Helvetica, sans-serif\" font-size=\"14\"><g stroke=\"#d5dcda\" stroke-width=\"1\"><line x1=\"20\" y1=\"280.0\" x2=\"20\" y2=\"10.0\"/><line x1=\"70\" y1=\"280.0\" x2=\"70\" y2=\"10.0\"/><line x1=\"120\" y1=\"280.0\" x2=\"120\" y2=\"10.0\"/><line x1=\"170\" y1=\"280.0\" x2=\"170\" y2=\"10.0\"/><line x1=\"220\" y1=\"280.0\" x2=\"220\" y2=\"10.0\"/><line x1=\"270\" y1=\"280.0\" x2=\"270\" y2=\"10.0\"/><line x1=\"10.0\" y1=\"240\" x2=\"290.0\" y2=\"240\"/><line x1=\"10.0\" y1=\"190\" x2=\"290.0\" y2=\"190\"/><line x1=\"10.0\" y1=\"140\" x2=\"290.0\" y2=\"140\"/><line x1=\"10.0\" y1=\"90\" x2=\"290.0\" y2=\"90\"/><line x1=\"10.0\" y1=\"40\" x2=\"290.0\" y2=\"40\"/></g><g stroke=\"#1b2a2c\" stroke-width=\"1.5\"><line x1=\"10.0\" y1=\"240\" x2=\"290.0\" y2=\"240\"/><line x1=\"70\" y1=\"280.0\" x2=\"70\" y2=\"10.0\"/></g><polyline fill=\"none\" stroke=\"#257de0\" stroke-width=\"2.5\" stroke-linejoin=\"round\" points=\"20.0,190.0 22.5,194.9 25.0,199.5 27.5,203.9 30.0,208.0 32.5,211.9 35.0,215.5 37.5,218.9 40.0,222.0 42.5,224.9 45.0,227.5 47.5,229.9 50.0,232.0 52.5,233.9 55.0,235.5 57.5,236.9 60.0,238.0 62.5,238.9 65.0,239.5 67.5,239.9 70.0,240.0 72.5,239.9 75.0,239.5 77.5,238.9 80.0,238.0 82.5,236.9 85.0,235.5 87.5,233.9 90.0,232.0 92.5,229.9 95.0,227.5 97.5,224.9 100.0,222.0 102.5,218.9 105.0,215.5 107.5,211.9 110.0,208.0 112.5,203.9 115.0,199.5 117.5,194.9 120.0,190.0 122.5,184.9 125.0,179.5 127.5,173.9 130.0,168.0 132.5,161.9 135.0,155.5 137.5,148.9 140.0,142.0 142.5,134.9 145.0,127.5 147.5,119.9 150.0,112.0 152.5,103.9 155.0,95.5 157.5,86.9 160.0,78.0 162.5,68.9 165.0,59.5 167.5,49.9 170.0,40.0 172.5,29.9 175.0,19.5\"/><line x1=\"77.5\" y1=\"275.0\" x2=\"210.0\" y2=\"10.0\" stroke=\"#d8463f\" stroke-width=\"2.2\"/><circle cx=\"120\" cy=\"190\" r=\"4.5\" fill=\"#1b2a2c\"/><text x=\"129\" y=\"206\" font-weight=\"bold\" fill=\"#1b2a2c\">A</text><circle cx=\"170\" cy=\"90\" r=\"4.5\" fill=\"#1b2a2c\"/><text x=\"180\" y=\"95\" font-weight=\"bold\" fill=\"#1b2a2c\">B</text><g fill=\"#1b2a2c\"><text x=\"120\" y=\"257\" text-anchor=\"middle\">1</text><text x=\"63\" y=\"195\" text-anchor=\"end\">1</text><text x=\"61\" y=\"257\" text-anchor=\"middle\">0</text><text x=\"286.0\" y=\"232\">x</text><text x=\"78\" y=\"16.0\">y</text></g><text x=\"16\" y=\"178\" fill=\"#1a5fb4\" font-style=\"italic\">C</text><text x=\"216.0\" y=\"22.0\" fill=\"#bd2529\" font-weight=\"bold\">T</text></svg>"
  },
  "demo": true
 },
 {
  "format": "ardoise-module",
  "version": 1,
  "id": "physique-electricite",
  "title": "Circuits électriques et loi d'Ohm",
  "subject": "Physique-chimie",
  "level": "Seconde",
  "description": "Tension, intensité, loi d'Ohm, circuits en série et en dérivation, puissance et énergie.",
  "icon": "Ω",
  "color": "orange",
  "lang": "fr",
  "author": "Ardoise",
  "course": [
   {
    "id": "s1",
    "title": "Tension et intensité",
    "content": "Dans un circuit électrique, deux grandeurs décrivent ce qui se passe : l'intensité du courant et la tension.\n\n> [!definition] Intensité\n> L'**intensité** $I$ mesure le débit de charges électriques dans un fil. Elle s'exprime en **ampères** (A) et se mesure avec un **ampèremètre**, branché **en série**.\n\n> [!definition] Tension\n> La **tension** $U$ entre deux points mesure la différence d'état électrique entre ces points. Elle s'exprime en **volts** (V) et se mesure avec un **voltmètre**, branché **en dérivation**.\n\nUne image aide à s'y retrouver : le courant ressemble à de l'eau qui circule dans un tuyau (un débit), et la tension à la différence de hauteur qui la fait couler.\n\n| Grandeur | Symbole | Unité | Appareil | Branchement |\n|---|---|---|---|---|\n| Intensité | $I$ | ampère (A) | ampèremètre | en série |\n| Tension | $U$ | volt (V) | voltmètre | en dérivation |\n| Résistance | $R$ | ohm ($\\Omega$) | ohmmètre | composant seul, hors circuit |\n\n> [!attention] Conversions\n> $1 \\text{ mA} = 0,001 \\text{ A}$ et $1 \\text{ k}\\Omega = 1000\\ \\Omega$. Dans les formules, on utilise toujours les ampères, les volts et les ohms.\n\n## Ordres de grandeur\n\n- Pile ronde : $1,5$ V. Batterie de voiture : $12$ V. Prise du secteur en France : $230$ V.\n- Diode électroluminescente (DEL) : environ $20$ mA. Bouilloire : environ $9$ A."
   },
   {
    "id": "s2",
    "title": "La loi d'Ohm",
    "content": "Un **conducteur ohmique**, ou résistor, s'oppose au passage du courant. Sa **résistance** $R$ s'exprime en ohms ($\\Omega$).\n\n> [!theoreme] Loi d'Ohm\n> La tension aux bornes d'un conducteur ohmique est proportionnelle à l'intensité du courant qui le traverse :\n> $$U = R \\times I$$\n> avec $U$ en volts, $R$ en ohms et $I$ en ampères.\n\nOn en déduit $I = \\dfrac{U}{R}$ et $R = \\dfrac{U}{I}$.\n\nLa **caractéristique** d'un conducteur ohmique, c'est-à-dire le graphique de $U$ en fonction de $I$, est une droite qui passe par l'origine. Plus la résistance est grande, plus la droite est pentue.\n\n```graph\nU1(x) = 100*x\nU2(x) = 220*x\nx : 0 .. 0.06\ny : 0 .. 12\nxlabel : Intensité I (A)\nylabel : Tension U (V)\ntitre : Caractéristiques de deux résistors, de 100 Ω et de 220 Ω\n```\n\n> [!exemple]\n> Un résistor de $220\\ \\Omega$ est traversé par un courant de $50$ mA, soit $0,050$ A.\n> $$U = R \\times I = 220 \\times 0,050 = 11 \\text{ V}$$\n\n> [!methode] Appliquer la loi d'Ohm\n> 1. Repérer les deux grandeurs connues parmi $U$, $R$ et $I$.\n> 2. Convertir : les milliampères en ampères, les kilo-ohms en ohms.\n> 3. Choisir la bonne forme : $U = R \\times I$, $I = \\dfrac{U}{R}$ ou $R = \\dfrac{U}{I}$.\n> 4. Calculer, puis écrire le résultat avec son unité."
   },
   {
    "id": "s3",
    "title": "Circuits en série et en dérivation",
    "content": "## En série\n\n![Un générateur et deux résistors branchés en série](asset:circuit-serie)\n\nLes dipôles sont placés à la suite les uns des autres : le circuit ne forme qu'une seule boucle.\n\n> [!propriete] Lois du circuit en série\n> - **Unicité de l'intensité** : l'intensité est la même en tout point du circuit.\n> - **Additivité des tensions** : la tension aux bornes du générateur est la somme des tensions aux bornes des autres dipôles, $U_G = U_1 + U_2$.\n\nDeux résistors en série se comportent comme un seul, de résistance $R = R_1 + R_2$.\n\n> [!exemple]\n> Deux résistors $R_1 = 100\\ \\Omega$ et $R_2 = 150\\ \\Omega$ sont en série aux bornes d'un générateur de $5$ V.\n> La résistance totale vaut $250\\ \\Omega$, donc $I = \\dfrac{5}{250} = 0,02$ A.\n> Les tensions valent $U_1 = 100 \\times 0,02 = 2$ V et $U_2 = 150 \\times 0,02 = 3$ V. On retrouve bien $2 + 3 = 5$ V.\n\n## En dérivation\n\n![Un générateur et deux résistors branchés en dérivation](asset:circuit-derivation)\n\nLe circuit comporte plusieurs branches, reliées en des points appelés **nœuds**.\n\n> [!propriete] Lois du circuit en dérivation\n> - **Unicité de la tension** : des dipôles branchés en dérivation ont la même tension à leurs bornes.\n> - **Loi des nœuds** : l'intensité dans la branche principale est la somme des intensités dans les branches dérivées, $I = I_1 + I_2$.\n\n> [!astuce]\n> À la maison, les appareils sont branchés en dérivation : chacun reçoit $230$ V, et l'on peut en éteindre un sans éteindre les autres."
   },
   {
    "id": "s4",
    "title": "Puissance et énergie",
    "content": "> [!definition] Puissance électrique\n> La **puissance** reçue par un dipôle est le produit de la tension à ses bornes par l'intensité qui le traverse :\n> $$P = U \\times I$$\n> avec $P$ en watts (W), $U$ en volts et $I$ en ampères.\n\n> [!definition] Énergie électrique\n> L'**énergie** consommée pendant une durée $t$ vaut :\n> $$E = P \\times t$$\n> Elle s'exprime en joules (J) si $P$ est en watts et $t$ en secondes, ou en **kilowattheures** (kWh) si $P$ est en kilowatts et $t$ en heures.\n\nUn kilowattheure vaut $3\\,600\\,000$ J. C'est l'unité qui figure sur les factures d'électricité.\n\n> [!formule] Effet Joule\n> Un conducteur ohmique transforme l'énergie électrique en chaleur. En combinant $P = U \\times I$ et $U = R \\times I$ :\n> $$P = R \\times I^2$$\n\n> [!exemple]\n> Une bouilloire de $2000$ W fonctionne pendant $3$ minutes, soit $180$ s.\n> $E = 2000 \\times 180 = 360\\,000$ J. En kilowattheures : $2 \\text{ kW} \\times 0,05 \\text{ h} = 0,1$ kWh.\n\n> [!attention] Sécurité\n> Si l'intensité dépasse ce que les fils supportent, ils chauffent. Un **fusible** ou un **disjoncteur** ouvre alors le circuit pour éviter un incendie."
   }
  ],
  "cards": [
   {
    "id": "c1",
    "front": "Loi d'Ohm",
    "back": "$U = R \\times I$",
    "accept": [
     "U=RI",
     "U=R*I",
     "U = R x I"
    ],
    "note": "$U$ en volts, $R$ en ohms, $I$ en ampères.",
    "topic": "Loi d'Ohm"
   },
   {
    "id": "c2",
    "front": "Unité de la tension électrique",
    "back": "le volt (V)",
    "accept": [
     "volt",
     "le volt",
     "volts",
     "V"
    ],
    "topic": "Grandeurs"
   },
   {
    "id": "c3",
    "front": "Unité de l'intensité du courant",
    "back": "l'ampère (A)",
    "accept": [
     "ampère",
     "l'ampère",
     "ampères",
     "A"
    ],
    "topic": "Grandeurs"
   },
   {
    "id": "c4",
    "front": "Unité de la résistance",
    "back": "l'ohm ($\\Omega$)",
    "accept": [
     "ohm",
     "l'ohm",
     "ohms",
     "Ω"
    ],
    "topic": "Grandeurs"
   },
   {
    "id": "c5",
    "front": "Appareil qui mesure une tension",
    "back": "le voltmètre",
    "accept": [
     "voltmètre",
     "un voltmètre"
    ],
    "topic": "Mesures"
   },
   {
    "id": "c6",
    "front": "Appareil qui mesure une intensité",
    "back": "l'ampèremètre",
    "accept": [
     "ampèremètre",
     "un ampèremètre"
    ],
    "topic": "Mesures"
   },
   {
    "id": "c7",
    "front": "Comment branche-t-on un voltmètre ?",
    "back": "en dérivation",
    "accept": [
     "dérivation",
     "en parallèle"
    ],
    "note": "Il se place aux bornes du dipôle étudié.",
    "topic": "Mesures"
   },
   {
    "id": "c8",
    "front": "Comment branche-t-on un ampèremètre ?",
    "back": "en série",
    "accept": [
     "série"
    ],
    "note": "Le courant à mesurer doit le traverser.",
    "topic": "Mesures"
   },
   {
    "id": "c9",
    "front": "Loi des nœuds",
    "back": "$I = I_1 + I_2$",
    "accept": [
     "I=I1+I2"
    ],
    "note": "L'intensité dans la branche principale est la somme des intensités dans les branches dérivées.",
    "topic": "Circuits"
   },
   {
    "id": "c10",
    "front": "Additivité des tensions dans un circuit en série",
    "back": "$U_G = U_1 + U_2$",
    "accept": [
     "UG=U1+U2",
     "U=U1+U2"
    ],
    "topic": "Circuits"
   },
   {
    "id": "c11",
    "front": "Résistance équivalente à $R_1$ et $R_2$ branchés en série",
    "back": "$R_1 + R_2$",
    "accept": [
     "R1+R2"
    ],
    "topic": "Circuits"
   },
   {
    "id": "c12",
    "front": "Puissance électrique reçue par un dipôle",
    "back": "$P = U \\times I$",
    "accept": [
     "P=UI",
     "P=U*I"
    ],
    "topic": "Puissance et énergie"
   },
   {
    "id": "c13",
    "front": "Énergie électrique consommée pendant une durée $t$",
    "back": "$E = P \\times t$",
    "accept": [
     "E=Pt",
     "E=P*t"
    ],
    "topic": "Puissance et énergie"
   },
   {
    "id": "c14",
    "front": "Unité de la puissance",
    "back": "le watt (W)",
    "accept": [
     "watt",
     "le watt",
     "watts",
     "W"
    ],
    "topic": "Puissance et énergie"
   },
   {
    "id": "c15",
    "front": "Conversion : $1$ mA en ampères",
    "back": "$0,001$ A",
    "accept": [
     "0,001",
     "0.001",
     "0,001 A",
     "0.001 A",
     "1e-3",
     "10^-3"
    ],
    "topic": "Grandeurs"
   },
   {
    "id": "c16",
    "front": "Puissance dissipée par effet Joule dans un résistor",
    "back": "$P = R \\times I^2$",
    "accept": [
     "P=RI^2",
     "P=R*I^2",
     "P=RI²"
    ],
    "topic": "Puissance et énergie"
   }
  ],
  "exercises": [
   {
    "id": "q1",
    "type": "mcq",
    "topic": "Grandeurs",
    "difficulty": 1,
    "section": "s1",
    "question": "Quelle grandeur mesure-t-on avec un voltmètre ?",
    "choices": [
     {
      "text": "La tension",
      "correct": true
     },
     {
      "text": "L'intensité",
      "feedback": "L'intensité se mesure avec un ampèremètre."
     },
     {
      "text": "La résistance"
     },
     {
      "text": "La puissance"
     }
    ],
    "explanation": "Le voltmètre mesure la tension, en volts. Il se branche en dérivation."
   },
   {
    "id": "q2",
    "type": "mcq",
    "topic": "Circuits",
    "difficulty": 1,
    "section": "s3",
    "question": "Lequel de ces schémas montre deux résistors branchés en dérivation ?",
    "choices": [
     {
      "text": "",
      "image": {
       "src": "asset:circuit-derivation",
       "alt": "Un générateur et deux résistors placés sur deux branches distinctes"
      },
      "correct": true
     },
     {
      "text": "",
      "image": {
       "src": "asset:circuit-serie",
       "alt": "Un générateur et deux résistors placés à la suite sur une seule boucle"
      },
      "feedback": "Une seule boucle : c'est un circuit en série."
     },
     {
      "text": "",
      "image": {
       "src": "asset:circuit-simple",
       "alt": "Un générateur et un seul résistor"
      }
     }
    ],
    "explanation": "En dérivation, le circuit comporte plusieurs branches reliées par des nœuds. Chaque résistor est sur sa propre branche."
   },
   {
    "id": "q3",
    "type": "mcq",
    "topic": "Circuits",
    "difficulty": 1,
    "section": "s3",
    "question": "Dans ce circuit, comment sont branchés les résistors $R_1$ et $R_2$ ?",
    "image": {
     "src": "asset:circuit-serie",
     "alt": "Un générateur G et deux résistors R1 et R2 sur une même boucle"
    },
    "choices": [
     {
      "text": "En série",
      "correct": true
     },
     {
      "text": "En dérivation"
     },
     {
      "text": "En court-circuit"
     }
    ],
    "explanation": "Le circuit ne forme qu'une seule boucle : le même courant traverse les deux résistors, ils sont en série."
   },
   {
    "id": "q4",
    "type": "true_false",
    "topic": "Grandeurs",
    "difficulty": 1,
    "section": "s1",
    "question": "Un ampèremètre se branche en dérivation aux bornes du dipôle étudié.",
    "answer": false,
    "explanation": "L'ampèremètre se branche en série, pour être traversé par le courant à mesurer. C'est le voltmètre qui se branche en dérivation."
   },
   {
    "id": "q5",
    "type": "true_false",
    "topic": "Circuits",
    "difficulty": 1,
    "section": "s3",
    "question": "Dans un circuit en série, l'intensité du courant est la même en tout point.",
    "answer": true,
    "explanation": "C'est la loi d'unicité de l'intensité dans un circuit en série."
   },
   {
    "id": "q6",
    "type": "numeric",
    "topic": "Loi d'Ohm",
    "difficulty": 1,
    "section": "s2",
    "question": "Un résistor de $220\\ \\Omega$ est traversé par un courant de $0,050$ A. Calculer la tension à ses bornes.",
    "answer": 11,
    "unit": "V",
    "tolerance": 0.05,
    "explanation": "$U = R \\times I = 220 \\times 0,050 = 11$ V.",
    "help": [
     {
      "type": "formula",
      "title": "Loi d'Ohm",
      "content": "$U = R \\times I$, avec $U$ en volts, $R$ en ohms et $I$ en ampères."
     }
    ]
   },
   {
    "id": "q7",
    "type": "numeric",
    "topic": "Loi d'Ohm",
    "difficulty": 2,
    "section": "s2",
    "question": "Un résistor de $[[R]]\\ \\Omega$ est traversé par un courant de $[[I]]$ mA. Calculer la tension à ses bornes.",
    "variables": {
     "R": {
      "values": [
       100,
       220,
       330,
       470
      ]
     },
     "I": {
      "min": 10,
      "max": 50,
      "step": 5
     }
    },
    "answer": "R * I / 1000",
    "unit": "V",
    "tolerancePercent": 1,
    "hint": "Convertissez d'abord l'intensité en ampères.",
    "explanation": "$I = [[I]] \\text{ mA} = [[=I/1000]] \\text{ A}$, donc $U = R \\times I = [[R]] \\times [[=I/1000]] = [[=R*I/1000]]$ V.",
    "help": [
     {
      "type": "formula",
      "title": "Loi d'Ohm",
      "content": "$U = R \\times I$"
     },
     {
      "type": "warning",
      "content": "La loi d'Ohm s'emploie en unités de base : convertissez les milliampères en ampères ($1$ mA $= 0,001$ A)."
     },
     {
      "type": "example",
      "title": "Avec d'autres valeurs",
      "content": "Pour $R = 680\\ \\Omega$ et $I = 25$ mA : $I = 0,025$ A, donc $U = 680 \\times 0,025 = 17$ V."
     }
    ]
   },
   {
    "id": "q8",
    "type": "numeric",
    "topic": "Loi d'Ohm",
    "difficulty": 2,
    "section": "s2",
    "question": "Une lampe fonctionne sous $6$ V et est traversée par un courant de $0,3$ A. Quelle est sa résistance dans ces conditions ?",
    "answer": 20,
    "unit": "Ω",
    "tolerance": 0.1,
    "explanation": "$R = \\dfrac{U}{I} = \\dfrac{6}{0,3} = 20\\ \\Omega$.",
    "help": [
     {
      "type": "formula",
      "title": "Loi d'Ohm",
      "content": "$U = R \\times I$, donc $R = \\dfrac{U}{I}$ et $I = \\dfrac{U}{R}$."
     }
    ]
   },
   {
    "id": "q9",
    "type": "numeric",
    "topic": "Loi d'Ohm",
    "difficulty": 2,
    "section": "s2",
    "question": "Quelle intensité traverse un résistor de $1\\ \\text{k}\\Omega$ soumis à une tension de $5$ V ? Donner le résultat en milliampères.",
    "answer": 5,
    "unit": "mA",
    "tolerance": 0.05,
    "hint": "$1\\ \\text{k}\\Omega = 1000\\ \\Omega$.",
    "explanation": "$I = \\dfrac{U}{R} = \\dfrac{5}{1000} = 0,005$ A, soit $5$ mA.",
    "help": [
     {
      "type": "formula",
      "title": "Loi d'Ohm",
      "content": "$I = \\dfrac{U}{R}$, avec $U$ en volts et $R$ en ohms : $I$ est alors en ampères."
     },
     {
      "type": "reminder",
      "title": "Conversion",
      "content": "$1$ A $= 1000$ mA"
     },
     {
      "type": "warning",
      "content": "Le résultat est demandé en milliampères : pensez à convertir à la fin."
     }
    ]
   },
   {
    "id": "q10",
    "type": "numeric",
    "topic": "Circuits",
    "difficulty": 2,
    "section": "s3",
    "question": "Deux résistors $R_1 = 100\\ \\Omega$ et $R_2 = 150\\ \\Omega$ sont branchés en série aux bornes d'un générateur de $5$ V. Quelle est l'intensité du courant, en milliampères ?",
    "answer": 20,
    "unit": "mA",
    "tolerance": 0.2,
    "explanation": "En série, les résistances s'ajoutent : $R = 250\\ \\Omega$. Donc $I = \\dfrac{5}{250} = 0,02$ A, soit $20$ mA.",
    "help": [
     {
      "type": "formula",
      "title": "En série",
      "content": "$R = R_1 + R_2$, puis $I = \\dfrac{U}{R}$"
     },
     {
      "type": "method",
      "content": "1. Calculez la résistance équivalente.\n2. Appliquez la loi d'Ohm au circuit entier.\n3. Convertissez le résultat en milliampères."
     }
    ]
   },
   {
    "id": "q11",
    "type": "numeric",
    "topic": "Circuits",
    "difficulty": 2,
    "section": "s3",
    "question": "À un nœud, le courant principal vaut $0,5$ A. L'une des deux branches dérivées est parcourue par $0,2$ A. Quelle est l'intensité dans l'autre branche ?",
    "answer": 0.3,
    "unit": "A",
    "tolerance": 0.005,
    "explanation": "Loi des nœuds : $I = I_1 + I_2$, donc $I_2 = 0,5 - 0,2 = 0,3$ A.",
    "help": [
     {
      "type": "reminder",
      "title": "Loi des nœuds",
      "content": "L'intensité qui arrive à un nœud est égale à la somme des intensités qui en repartent : $I = I_1 + I_2$."
     }
    ]
   },
   {
    "id": "q12",
    "type": "numeric",
    "topic": "Puissance et énergie",
    "difficulty": 2,
    "section": "s4",
    "question": "Un appareil de $[[P]]$ W fonctionne pendant $[[t]]$ minutes. Quelle énergie consomme-t-il, en kilowattheures ?",
    "variables": {
     "P": {
      "values": [
       500,
       1000,
       1500,
       2000
      ]
     },
     "t": {
      "values": [
       12,
       15,
       30,
       45,
       60
      ]
     }
    },
    "answer": "P / 1000 * t / 60",
    "unit": "kWh",
    "tolerancePercent": 2,
    "hint": "Exprimez la puissance en kilowatts et la durée en heures.",
    "explanation": "$E = P \\times t = [[=P/1000]] \\text{ kW} \\times [[=t/60]] \\text{ h} = [[=P/1000*t/60]]$ kWh.",
    "help": [
     {
      "type": "formula",
      "title": "Énergie électrique",
      "content": "$E = P \\times t$ : en kilowattheures quand $P$ est en kilowatts et $t$ en heures."
     },
     {
      "type": "warning",
      "content": "$20$ minutes ne font pas $0,20$ h, mais $\\dfrac{20}{60} \\approx 0,33$ h."
     },
     {
      "type": "example",
      "title": "Avec d'autres valeurs",
      "content": "Un appareil de $800$ W pendant $90$ minutes : $E = 0,8 \\text{ kW} \\times 1,5 \\text{ h} = 1,2$ kWh."
     }
    ]
   },
   {
    "id": "q13",
    "type": "mcq",
    "topic": "Puissance et énergie",
    "difficulty": 2,
    "section": "s4",
    "question": "Quelle est la puissance reçue par une lampe traversée par $0,5$ A sous une tension de $12$ V ?",
    "choices": [
     {
      "text": "$6$ W",
      "correct": true
     },
     {
      "text": "$24$ W",
      "feedback": "C'est $U$ divisé par $I$, qui donne une résistance."
     },
     {
      "text": "$12,5$ W"
     },
     {
      "text": "$0,04$ W"
     }
    ],
    "explanation": "$P = U \\times I = 12 \\times 0,5 = 6$ W.",
    "help": [
     {
      "type": "formula",
      "title": "Puissance électrique",
      "content": "$P = U \\times I$, en watts quand $U$ est en volts et $I$ en ampères."
     }
    ]
   },
   {
    "id": "q14",
    "type": "text",
    "topic": "Grandeurs",
    "difficulty": 1,
    "section": "s1",
    "question": "Quelle est l'unité de la résistance électrique ?",
    "answers": [
     "ohm",
     "ohms",
     "l'ohm",
     "Ω"
    ],
    "explanation": "La résistance s'exprime en ohms, de symbole $\\Omega$."
   },
   {
    "id": "q15",
    "type": "cloze",
    "topic": "Grandeurs",
    "difficulty": 1,
    "section": "s1",
    "mode": "bank",
    "text": "La tension se mesure en {{volts}} avec un {{voltmètre}}, branché en {{dérivation}}. L'intensité se mesure en {{ampères}} avec un {{ampèremètre}}, branché en {{série}}.",
    "distractors": [
     "ohms",
     "wattmètre"
    ]
   },
   {
    "id": "q16",
    "type": "order",
    "topic": "Loi d'Ohm",
    "difficulty": 1,
    "section": "s2",
    "question": "Remettre dans l'ordre les étapes d'un calcul avec la loi d'Ohm.",
    "items": [
     "Repérer les grandeurs connues",
     "Convertir dans les unités de base : ampères, volts, ohms",
     "Choisir la forme adaptée de la formule",
     "Calculer et écrire le résultat avec son unité"
    ]
   },
   {
    "id": "q17",
    "type": "match",
    "topic": "Grandeurs",
    "difficulty": 1,
    "section": "s1",
    "question": "Associer chaque grandeur à son unité.",
    "pairs": [
     [
      "Tension",
      "volt (V)"
     ],
     [
      "Intensité",
      "ampère (A)"
     ],
     [
      "Résistance",
      "ohm ($\\Omega$)"
     ],
     [
      "Puissance",
      "watt (W)"
     ],
     [
      "Énergie",
      "joule (J)"
     ]
    ]
   },
   {
    "id": "q18",
    "type": "mcq",
    "topic": "Circuits",
    "difficulty": 2,
    "section": "s3",
    "question": "Quelles affirmations sont vraies pour des dipôles branchés en dérivation ?",
    "choices": [
     {
      "text": "Ils ont la même tension à leurs bornes",
      "correct": true
     },
     {
      "text": "L'intensité principale est la somme des intensités des branches",
      "correct": true
     },
     {
      "text": "Ils sont forcément traversés par la même intensité",
      "feedback": "Seulement s'ils sont identiques."
     },
     {
      "text": "Si l'on en débranche un, les autres s'arrêtent",
      "feedback": "C'est le cas en série, pas en dérivation."
     }
    ],
    "explanation": "En dérivation : unicité de la tension et loi des nœuds. Chaque branche fonctionne indépendamment des autres."
   },
   {
    "id": "q19",
    "type": "true_false",
    "topic": "Loi d'Ohm",
    "difficulty": 2,
    "section": "s2",
    "question": "Si l'on double la tension aux bornes d'un conducteur ohmique, l'intensité qui le traverse double aussi.",
    "answer": true,
    "explanation": "D'après la loi d'Ohm, $I = \\dfrac{U}{R}$ : à résistance constante, l'intensité est proportionnelle à la tension.",
    "help": [
     {
      "type": "method",
      "content": "Écrivez $I$ en fonction de $U$ et de $R$, puis regardez ce que devient $I$ quand $U$ double."
     }
    ]
   },
   {
    "id": "q20",
    "type": "open",
    "topic": "Puissance et énergie",
    "difficulty": 3,
    "points": 2,
    "section": "s4",
    "question": "Une multiprise alimente en même temps un radiateur de $2000$ W et une bouilloire de $2200$ W, sous $230$ V. Son fusible est prévu pour $16$ A. Que va-t-il se passer ? Justifier par un calcul.",
    "modelAnswer": "La puissance totale vaut $2000 + 2200 = 4200$ W.\n\nL'intensité appelée est $I = \\dfrac{P}{U} = \\dfrac{4200}{230} \\approx 18,3$ A.\n\nCette intensité dépasse les $16$ A que le fusible supporte : il fond et ouvre le circuit. Il évite ainsi que les fils de la multiprise ne s'échauffent dangereusement.",
    "criteria": [
     "Puissance totale : $4200$ W",
     "Calcul de l'intensité : $I = P / U$, environ $18,3$ A",
     "Comparaison avec la limite de $16$ A",
     "Conclusion : le fusible coupe le circuit pour éviter la surchauffe"
    ],
    "keywords": [
     "puissance",
     "intensité",
     "fusible",
     "surchauffe"
    ],
    "help": [
     {
      "type": "method",
      "content": "1. Calculez la puissance totale des appareils branchés.\n2. Déduisez-en l'intensité appelée.\n3. Comparez-la à la limite du fusible, puis concluez."
     },
     {
      "type": "reminder",
      "title": "Appareils sur une même prise",
      "content": "Ils sont branchés en dérivation : leurs puissances s'ajoutent. L'intensité vaut $I = \\dfrac{P}{U}$."
     }
    ]
   },
   {
    "id": "q21",
    "type": "multi",
    "topic": "Circuits",
    "difficulty": 3,
    "points": 3,
    "section": "s3",
    "question": "Dans ce montage en série, le générateur délivre $[[E]]$ V. Les résistors valent $R_1 = [[R1]]\\ \\Omega$ et $R_2 = [[R2]]\\ \\Omega$.",
    "image": {
     "src": "asset:circuit-serie",
     "alt": "Un générateur G et deux résistors R1 et R2 sur une même boucle"
    },
    "variables": {
     "E": {
      "values": [
       6,
       9,
       12
      ]
     },
     "R1": {
      "values": [
       100,
       220,
       330
      ]
     },
     "R2": {
      "values": [
       150,
       470,
       680
      ]
     }
    },
    "parts": [
     {
      "label": "Intensité du courant dans le circuit",
      "answer": "E / (R1 + R2) * 1000",
      "unit": "mA",
      "tolerancePercent": 2,
      "explanation": "$I = \\dfrac{E}{R_1 + R_2} = \\dfrac{[[E]]}{[[=R1+R2]]}$ A, soit $[[=E/(R1+R2)*1000:1]]$ mA."
     },
     {
      "label": "Tension aux bornes de $R_1$",
      "answer": "E * R1 / (R1 + R2)",
      "unit": "V",
      "tolerancePercent": 2,
      "explanation": "$U_1 = R_1 \\times I = [[=E*R1/(R1+R2):2]]$ V."
     },
     {
      "label": "Tension aux bornes de $R_2$",
      "answer": "E * R2 / (R1 + R2)",
      "unit": "V",
      "tolerancePercent": 2,
      "explanation": "$U_2 = E - U_1 = [[=E*R2/(R1+R2):2]]$ V : on retrouve l'additivité des tensions."
     },
     {
      "label": "Puissance fournie par le générateur",
      "answer": "E * E / (R1 + R2) * 1000",
      "unit": "mW",
      "tolerancePercent": 2,
      "explanation": "$P = E \\times I = [[=E*E/(R1+R2)*1000:0]]$ mW."
     }
    ],
    "hint": "Commencez par la résistance équivalente : en série, les résistances s'ajoutent.",
    "explanation": "On calcule d'abord l'intensité, la même en tout point d'un circuit en série, puis chaque tension avec la loi d'Ohm.",
    "help": [
     {
      "type": "formula",
      "title": "Les relations utiles",
      "content": "En série : $R = R_1 + R_2$. Loi d'Ohm : $U = R \\times I$. Puissance : $P = U \\times I$."
     },
     {
      "type": "method",
      "content": "1. Calculez l'intensité avec la résistance équivalente.\n2. Déduisez-en chaque tension avec la loi d'Ohm.\n3. Vérifiez que $U_1 + U_2 = E$."
     },
     {
      "type": "example",
      "title": "Avec d'autres valeurs",
      "content": "Pour $E = 10$ V, $R_1 = 400\\ \\Omega$ et $R_2 = 600\\ \\Omega$ : $I = \\dfrac{10}{1000} = 0,01$ A, soit $10$ mA, et $U_1 = 400 \\times 0,01 = 4$ V."
     },
     {
      "type": "warning",
      "content": "Les réponses sont attendues en mA et en mW : multipliez par $1000$ les résultats en ampères et en watts."
     }
    ]
   }
  ],
  "exam": {
   "questions": 10,
   "duration": 15,
   "passingScore": 50,
   "scale": 20
  },
  "assets": {
   "circuit-serie": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 300 180\" width=\"300\" height=\"180\" font-family=\"Arial, Helvetica, sans-serif\" font-size=\"14\"><polyline fill=\"none\" stroke=\"#1b2a2c\" stroke-width=\"2.2\" stroke-linejoin=\"round\" points=\"50,40 250,40 250,140 50,140 50,40\"/><circle cx=\"50\" cy=\"90\" r=\"17\" fill=\"#fff\" stroke=\"#1b2a2c\" stroke-width=\"2.2\"/><text x=\"50\" y=\"95\" text-anchor=\"middle\" font-weight=\"bold\" fill=\"#1b2a2c\">G</text><rect x=\"94\" y=\"29\" width=\"52\" height=\"22\" fill=\"#fff\" stroke=\"#1b2a2c\" stroke-width=\"2.2\"/><text x=\"120\" y=\"21\" text-anchor=\"middle\" fill=\"#1b2a2c\">R<tspan baseline-shift=\"sub\" font-size=\"10\">1</tspan></text><rect x=\"169\" y=\"29\" width=\"52\" height=\"22\" fill=\"#fff\" stroke=\"#1b2a2c\" stroke-width=\"2.2\"/><text x=\"195\" y=\"21\" text-anchor=\"middle\" fill=\"#1b2a2c\">R<tspan baseline-shift=\"sub\" font-size=\"10\">2</tspan></text></svg>",
   "circuit-derivation": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 300 190\" width=\"300\" height=\"190\" font-family=\"Arial, Helvetica, sans-serif\" font-size=\"14\"><polyline fill=\"none\" stroke=\"#1b2a2c\" stroke-width=\"2.2\" stroke-linejoin=\"round\" points=\"50,40 250,40 250,150 50,150 50,40\"/><polyline fill=\"none\" stroke=\"#1b2a2c\" stroke-width=\"2.2\" stroke-linejoin=\"round\" points=\"160,40 160,150\"/><circle cx=\"50\" cy=\"95\" r=\"17\" fill=\"#fff\" stroke=\"#1b2a2c\" stroke-width=\"2.2\"/><text x=\"50\" y=\"100\" text-anchor=\"middle\" font-weight=\"bold\" fill=\"#1b2a2c\">G</text><rect x=\"149\" y=\"69\" width=\"22\" height=\"52\" fill=\"#fff\" stroke=\"#1b2a2c\" stroke-width=\"2.2\"/><text x=\"178\" y=\"100\" fill=\"#1b2a2c\">R<tspan baseline-shift=\"sub\" font-size=\"10\">1</tspan></text><rect x=\"239\" y=\"69\" width=\"22\" height=\"52\" fill=\"#fff\" stroke=\"#1b2a2c\" stroke-width=\"2.2\"/><text x=\"268\" y=\"100\" fill=\"#1b2a2c\">R<tspan baseline-shift=\"sub\" font-size=\"10\">2</tspan></text><circle cx=\"160\" cy=\"40\" r=\"4\" fill=\"#1b2a2c\"/><circle cx=\"160\" cy=\"150\" r=\"4\" fill=\"#1b2a2c\"/></svg>",
   "circuit-simple": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 300 180\" width=\"300\" height=\"180\" font-family=\"Arial, Helvetica, sans-serif\" font-size=\"14\"><polyline fill=\"none\" stroke=\"#1b2a2c\" stroke-width=\"2.2\" stroke-linejoin=\"round\" points=\"50,40 250,40 250,140 50,140 50,40\"/><circle cx=\"50\" cy=\"90\" r=\"17\" fill=\"#fff\" stroke=\"#1b2a2c\" stroke-width=\"2.2\"/><text x=\"50\" y=\"95\" text-anchor=\"middle\" font-weight=\"bold\" fill=\"#1b2a2c\">G</text><rect x=\"129\" y=\"29\" width=\"52\" height=\"22\" fill=\"#fff\" stroke=\"#1b2a2c\" stroke-width=\"2.2\"/><text x=\"155\" y=\"21\" text-anchor=\"middle\" fill=\"#1b2a2c\">R</text></svg>"
  },
  "demo": true
 }
]; })(globalThis.A);
