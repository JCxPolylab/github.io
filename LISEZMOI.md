# Ardoise en ligne : guide d'installation

Cette version d'Ardoise se partage entre plusieurs personnes :

- chacun crée son compte avec un **pseudo** et un **mot de passe**, sans adresse e-mail ;
- les **modules sont partagés** : tout le monde les voit, seul leur auteur (ou un administrateur) peut les modifier ;
- **classements par module** (points d'entraînement, classement de la semaine, meilleure note d'examen, maîtrise) ;
- **défis** entre amis, **duels en direct**, **défi de la semaine**, séries, niveaux et badges.

Elle repose sur deux services gratuits : **Supabase** (la base de données et les comptes) et **GitHub Pages** (l'hébergement du site). Comptez une vingtaine de minutes, sans programmation.

## Contenu du dossier

| Élément | Rôle |
| --- | --- |
| `index.html`, `css/`, `js/`, `vendor/` | le site lui-même |
| `config.js` | **à compléter** : l'adresse et la clé de votre base Supabase |
| `supabase.sql` | le script qui installe la base (tables, fonctions, droits) |
| `outils/maintien-supabase.yml` | facultatif : garde la base éveillée (étape 7) |
| `spec.md` | le format des modules, à donner à une IA pour en créer |
| `LISEZMOI.md` | ce guide |

## 1. Créer la base Supabase

1. Créez un compte gratuit sur [supabase.com](https://supabase.com) (« Start your project » ; la connexion avec un compte GitHub marche aussi).
2. Cliquez sur **New project** :
   - **Name** : par exemple `ardoise` ;
   - **Database Password** : cliquez sur « Generate a password » et gardez-le de côté (Ardoise n'en a pas besoin, mais Supabase peut vous le redemander) ;
   - **Region** : une région européenne, proche de vos utilisateurs ;
   - laissez les options de sécurité par défaut : le **Data API** doit rester activé.
3. Cliquez sur **Create new project** et patientez une à deux minutes.

## 2. Installer les tables et les fonctions

1. Dans le menu de gauche du projet, ouvrez **SQL Editor**, puis créez une nouvelle requête (**New query** ou **+**).
2. Ouvrez le fichier `supabase.sql` avec un éditeur de texte (Bloc-notes, TextEdit…), copiez **tout** son contenu et collez-le dans l'éditeur de Supabase.
3. Cliquez sur **Run**. Le message attendu est « Success. No rows returned ».
   Si Supabase affiche un avertissement avant de lancer le script (opération « destructive », sécurité RLS…), confirmez : le script ne touche qu'à ses propres tables et n'efface aucune donnée.

Le script peut être relancé à tout moment : il met la base à jour sans rien perdre (voir l'étape 9).

## 3. Régler les comptes sans e-mail

Dans le menu de gauche, ouvrez **Authentication**, puis **Sign In / Providers** :

1. **Allow new users to sign up** doit être activé (c'est le cas par défaut).
2. Ouvrez le fournisseur **Email** (il doit rester activé), **désactivez « Confirm email »**, puis cliquez sur **Save**.

Pourquoi : Supabase identifie chaque compte par une adresse e-mail. Ardoise lui en donne une fictive, construite à partir du pseudo (`pseudo@ardoise.invalid`), à laquelle aucun message n'est jamais envoyé. Avec « Confirm email » activé, Supabase attendrait une confirmation qui n'arrivera jamais.

**Pour une classe entière.** Supabase limite le nombre d'inscriptions et de connexions venant d'une même adresse réseau : 30 inscriptions toutes les 5 minutes par défaut. Si tout un groupe crée ses comptes en même temps depuis le réseau d'un établissement, relevez ces limites dans **Authentication → Rate Limits** : celle des inscriptions et connexions (« sign-ups and sign-ins ») et celle des jetons (« token refreshes »), par exemple à 200, puis **Save**.

## 4. Relier le site à la base

1. Dans Supabase, cliquez sur le bouton **Connect** en haut de la page du projet. Vous y trouvez :
   - le **Project URL**, de la forme `https://abcdefghijkl.supabase.co` ;
   - la clé **publishable**, qui commence par `sb_publishable_`.
   (Les mêmes valeurs sont dans **Project Settings → Data API** pour l'adresse et **Project Settings → API Keys** pour la clé.)
2. Ouvrez `config.js` avec un éditeur de texte et collez ces deux valeurs entre les guillemets :

   ```js
   window.ARDOISE_CONFIG = {
     supabaseUrl: "https://abcdefghijkl.supabase.co",
     supabaseKey: "sb_publishable_…",
     name: "Ardoise de la classe",  // facultatif
   };
   ```

3. Enregistrez le fichier.

Ces deux valeurs sont publiques par nature : n'importe qui peut les lire dans le site, et c'est prévu. La protection vient de la base elle-même : chaque action passe par une fonction qui vérifie qui la demande et s'il en a le droit.

> **N'utilisez jamais la clé secrète** (`sb_secret_…`, ou l'ancienne clé `service_role`) : elle donne tous les droits sur la base. Ardoise refuse de démarrer si elle la trouve dans `config.js`. Si elle a été publiée par erreur, supprimez-la dans **Project Settings → API Keys** et créez-en une nouvelle.

## 5. Publier le site sur GitHub Pages

1. Créez un compte gratuit sur [github.com](https://github.com).
2. Créez un dépôt : bouton **New** (ou **+ → New repository**), nom `ardoise` par exemple, visibilité **Public** (obligatoire pour GitHub Pages gratuit), puis **Create repository**.
3. Sur la page du dépôt vide, cliquez sur le lien **uploading an existing file**. Faites glisser **le contenu** du dossier (pas le dossier lui-même) : `index.html`, `config.js` complété, les dossiers `css`, `js`, `vendor`, etc. Cliquez sur **Commit changes**.
   Le fichier caché `.nojekyll` n'apparaît pas toujours dans l'explorateur de fichiers : s'il manque, ce n'est pas grave.
4. Ouvrez **Settings → Pages**. Dans « Build and deployment », choisissez **Source : Deploy from a branch**, puis la branche **main** et le dossier **/ (root)**, et cliquez sur **Save**.
5. Une à deux minutes plus tard, l'adresse du site s'affiche en haut de cette page : `https://votre-compte.github.io/ardoise/`.

## 6. Premier lancement

1. Ouvrez l'adresse du site et créez votre compte : **le premier compte créé devient administrateur**.
2. L'écran d'accueil vous propose de publier les modules de démonstration (facultatif).
3. Donnez l'adresse du site aux autres : chacun crée son compte avec un pseudo et un mot de passe (8 caractères au moins). Le site marche sur ordinateur, téléphone et tablette.

Les pseudos sont uniques, sans tenir compte des majuscules ni des accents : « Élodie » et « elodie » sont le même compte.

## 7. Garder la base éveillée (conseillé)

Avec l'offre gratuite, Supabase **met en pause un projet resté une semaine sans activité**. Le site affiche alors « Le serveur ne répond pas ». Les données ne sont pas perdues : dans Supabase, ouvrez le projet et cliquez sur **Resume project** (quelques minutes). Au-delà de 90 jours de pause, le projet ne peut plus être relancé depuis le tableau de bord.

Pour éviter les pauses pendant les vacances, GitHub peut appeler la base tous les trois jours :

1. Dans votre dépôt GitHub, cliquez sur **Add file → Create new file**.
2. Comme nom de fichier, tapez exactement `.github/workflows/maintien-supabase.yml` (les `/` créent les dossiers).
3. Collez le contenu du fichier `outils/maintien-supabase.yml`, puis **Commit changes**.
4. Pour vérifier, ouvrez l'onglet **Actions**, choisissez « Garder la base Supabase éveillée », puis **Run workflow** : l'exécution doit finir en vert.

Limite à connaître : GitHub suspend ces tâches automatiques quand le dépôt n'a reçu **aucune modification pendant 60 jours** (il prévient par e-mail). Il suffit alors de les réactiver depuis l'onglet **Actions**, ou de modifier un fichier du dépôt de temps en temps.

## 8. Administrer au quotidien

L'administrateur trouve, dans **Réglages → Compte → Administration** :

- la liste des joueurs, avec pour chacun : **Réinitialiser le mot de passe**, **Nommer administrateur** (ou retirer ces droits), **Supprimer le compte** ;
- la liste des modules partagés, avec **Retirer** pour supprimer un module de n'importe quel auteur ;
- la publication des modules de démonstration.

**Mot de passe oublié** : sans adresse e-mail, il n'y a pas de lien de récupération. Un administrateur réinitialise le mot de passe : Ardoise crée un mot de passe provisoire à transmettre à la personne, qui le remplace ensuite dans **Réglages → Compte → Changer le mot de passe**.

**Modules** : chacun peut créer, importer et publier des modules. Seul l'auteur (ou un administrateur) peut modifier ou supprimer le sien ; les autres peuvent le **dupliquer** pour en faire leur propre version.

## 9. Mettre à jour Ardoise

1. Remplacez les fichiers du site dans le dépôt GitHub (**Add file → Upload files**), **sauf `config.js`**, qui contient vos réglages.
2. Si la nouvelle version contient un `supabase.sql`, relancez-le dans le **SQL Editor** de Supabase (étape 2) : il met les fonctions à jour sans toucher aux comptes, aux modules ni aux scores.

## 10. En cas de problème

| Ce qui s'affiche | Cause probable | Que faire |
| --- | --- | --- |
| « Configuration à terminer » | `config.js` n'est pas complété | Étape 4, puis rechargez la page (sur GitHub, la mise en ligne prend une minute ou deux). |
| « Clé secrète à remplacer » | la clé secrète a été collée dans `config.js` | Mettez la clé publishable, puis supprimez la clé secrète dans Supabase (étape 4). |
| « Le serveur ne répond pas » | projet en pause, adresse erronée ou connexion coupée | Vérifiez l'adresse dans `config.js` ; relancez le projet dans Supabase (étape 7). |
| « La clé Supabase indiquée dans config.js est refusée » | clé incomplète ou d'un autre projet | Recopiez la clé publishable (étape 4). |
| « La base n'est pas installée ou pas à jour » | script SQL pas lancé, ou version ancienne | Lancez `supabase.sql` (étape 2). |
| « La confirmation des e-mails est activée » | « Confirm email » est resté activé | Désactivez-le (étape 3), puis connectez-vous avec le compte créé. |
| « Supabase refuse l'adresse fictive des comptes » | le projet refuse le domaine `ardoise.invalid` | Dans `config.js`, retirez les `//` devant la ligne `domain` et remplacez `ardoise.invalid` par un nom de domaine qui vous appartient (aucun message n'y sera envoyé). **Uniquement avant le premier compte** : changer ce réglage ensuite empêcherait les comptes existants de se connecter. |
| « Trop de connexions depuis ce réseau » | limite d'inscriptions de Supabase atteinte | Patientez quelques minutes, ou relevez les limites (étape 3). |
| Le site n'a pas changé après une mise à jour | cache de GitHub Pages ou du navigateur | Attendez deux minutes, puis rechargez avec Ctrl + F5 (Cmd + Maj + R sur Mac). |

## À savoir

- **Limites de l'offre gratuite de Supabase** : 500 Mo de base de données et 5 Go de données transférées par mois, largement assez pour une classe. Les images sont stockées dans les modules (4 Mo au plus par module) : préférez des images légères.
- **Confidentialité** : aucune adresse e-mail ni donnée personnelle n'est demandée. Les pseudos, niveaux, badges et scores sont visibles de tous les inscrits (classements, défis). Les mots de passe ne sont jamais conservés en clair : Supabase n'en garde qu'une empreinte (hachage bcrypt).
- **Équité** : les réponses sont corrigées dans le navigateur de chaque joueur. La base plafonne les points (1 500 par jour et par module) et vérifie les règles des défis, mais une personne déterminée et habile en informatique pourrait tricher. Les classements servent à motiver, pas à noter.
- **Données de chacun** : la progression (cartes à réviser ou mises de côté, exercices réussis, examens, filtres choisis) est enregistrée dans la base et suit la personne sur tous ses appareils. « Supprimer mon compte » efface tout, sauf les modules publiés, qui restent partagés.
