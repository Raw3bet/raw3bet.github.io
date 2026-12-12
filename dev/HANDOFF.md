# RAW3BET : compte rendu pour reprendre le projet

*Mis à jour le 12 décembre 2026. À lire en entier avant de toucher au code.*

## 1. Le projet en bref

RAW3BET est une appli web de poker Texas Hold'em (PWA installable), **gratuite, en argent fictif uniquement** (euros fictifs, « sans valeur réelle »). Elle est en ligne sur **https://raw3bet.github.io**, en français, et sur `/en/` et `/es/` en anglais et en espagnol.

Le propriétaire n'est pas développeur. Il faut lui parler **en français**, simplement, et lui envoyer des captures d'écran.

Ce qu'elle contient :
- **Jeu et entraînement :** entraînement contre l'IA (5 niveaux : débutant, régulier, expert, champion, mélange), avec un coach en direct, une note sur 20, des XP et des missions du jour.
- **Jeu en ligne :** tables ouvertes (Sit & Go, cash game, tables avec robots), parties privées entre amis (tournoi ou cash game, recaves, bilan « qui doit combien à qui »), tournois multi-tables.
- **Social :** amis, avec un code de sécurité de 4 emojis ; clubs ; revanche.
- **Progression :** bankroll en euros fictifs, quiz, exercices, calculateur, grille des mains, profil, style de jeu, classement.
- **Autres :** Mode Télé ; guide de découverte à la première ouverture.

## 2. Règles à respecter (décisions du propriétaire)

- **Argent fictif uniquement.** Ne jamais vendre d'euros fictifs ni de jetons (risque juridique : régime JONUM de l'ANJ, et ce serait payer pour gagner).
- **Aucun robot sur les tables ouvertes**, sauf les tables du filtre « 🤖 Robots ».
- **Le logo ne change pas.** Le nom est **RAW3BET** partout, avec le sous-titre « Poker entre amis ».
- **Rester une appli web.** Pas d'APK ni de store pour l'instant.
- **Ne jamais publier** le vrai nom ni l'e-mail du propriétaire. Le nom public est « Raw3bet ».
- **Publicité :** jamais pendant une partie. Au plus une pub en quittant une partie, et des pubs volontaires contre un avantage.
- **Futur premium :** 3,99 €/mois ou 29,99 €/an, avec 10 jours d'essai. Rien de ce qui est gratuit aujourd'hui ne devient payant. Le premium arrive **après** le serveur (voir § 6).

## 3. Où est le code

Le dépôt GitHub `Raw3bet/raw3bet.github.io` contient :

| Dossier | Contenu |
|---|---|
| `/` (racine), `/en/`, `/es/` | **Le site en ligne**, fichiers *construits*. Ne pas les modifier à la main. |
| `dev/src/` | **Les sources** : `v2.html` (page et CSS) et les fichiers JS (`multi.js` : moteur de table et coach ; `club.js` : parties entre amis et tables ouvertes ; `friends.js` : amis et clubs ; `progress.js` : XP et statistiques ; `extra.js` : missions, pseudo, guide ; `home.js` : accueil ; `mtt.js` : tournois ; `brain.js` : textes du coach ; `sa.js` : réseau ; `core/` : moteur de règles et évaluateur de mains). `build.py` et `build_sa.py` construisent le site. |
| `dev/i18n/` | Traduction anglais et espagnol : `build_lang.py`, les unités de traduction (`en_*.json`, `es_*.json`) et les corrections appliquées après coup (`post_en.json`, `post_es.json`). |
| `dev/tests/` | Tests Playwright (`t7/*.js`, `smoke_en.js`, `smoke_es.js`), relais MQTT local (`mq/broker.js`) et tests d'attaque (`securite/`). |
| `dev/server/` | **Nouveau :** le serveur Cloudflare, en cours d'écriture (voir § 6). |

### Reconstruire le site

Les scripts utilisent des chemins absolus. Il faut recréer les dossiers de travail :

```bash
mkdir -p /home/user/headsup && cp -r dev/src/. /home/user/headsup/
S=/tmp/raw3bet-work && mkdir -p $S/i18n $S/mq && cp -r dev/i18n/. $S/i18n/ && cp -r dev/tests/mq/. $S/mq/
cd $S/i18n && npm install; cd $S/mq && npm install
# Français :
cd /home/user/headsup && python3 build.py && python3 build_sa.py && cp brand/icon.png brand/icon-192.png brand/icon-mask.png sa/
# Anglais et espagnol (le résultat va dans $S/i18n/b_en/sa et b_es/sa) :
cd $S/i18n && python3 build_lang.py en && python3 build_lang.py es
```

**Piège de traduction :** l'anglais et l'espagnol sont produits en traduisant des *morceaux du texte français*. Modifier une phrase française déjà traduite casse sa traduction, qui reste alors en français. Pour tout **nouveau** texte, utilisez `L3('français','english','español')` dans le JS, ou `data-l3="fr|en|es"` dans le HTML. Après chaque construction, comparez le nombre d'avertissements « trouvée 0 fois » de `build_lang.py` : environ 41 en anglais et 40 en espagnol aujourd'hui.

### Mettre en ligne

```bash
cd raw3bet.github.io && rm -rf en es && cp -r /home/user/headsup/sa/. . && mkdir en es \
 && cp -r $S/i18n/b_en/sa/. en/ && cp -r $S/i18n/b_es/sa/. es/ && git add -A && git commit -m "…" && git push
```

GitHub Pages publie en environ 1 minute. L'appli prévient alors les joueurs et affiche la fenêtre des nouveautés.

**Nouveautés :** à chaque mise en ligne, ajoutez une ligne dans `changes.json`, `changes_en.json` et `changes_es.json` (première entrée, liste `i`).

### Tester

Lancez trois serveurs : le relais MQTT local `node mq/broker.js` (port 8883), `python3 -m http.server 8766` dans `/home/user/headsup/sa`, et `python3 -m http.server 8771` dans `$S/i18n`. Lancez ensuite les tests.

Les tests principaux :

| Test | Ce qu'il vérifie |
|---|---|
| `friends.js` (avec `HK=q123`, valeur au hasard) | Amis |
| `clubs.js` | Clubs et revanche |
| `drop.js` | Coupure de réseau à 4 joueurs |
| `open.js`, `botsale.js` | Tables ouvertes |
| `galaxy.js` | Petit écran |
| `missgo.js` | Missions |
| `elim.js`, `tour.js` | Tournois et guide de découverte |
| `smoke_en.js`, `smoke_es.js` | Versions anglaise et espagnole |

Tous doivent finir sur `errs []`. Les chemins dans les tests pointent vers `/tmp/claude-0/.../scratchpad` : adaptez-les.

## 4. Fonctionnement actuel du jeu en ligne (sans serveur)

- Les joueurs se parlent par des **relais MQTT publics gratuits** (emqx, hivemq, mosquitto).
- **L'hôte de la table fait tourner la partie sur son téléphone :** il distribue les cartes, compte les mises et envoie l'état de la table aux autres.
- Les cartes privées sont **chiffrées** (AES-GCM). Les messages des amis et des clubs sont **signés** (ECDSA).
- La bankroll, les XP et les statistiques sont **gardés sur le téléphone** (`localStorage`).

## 5. Limites connues : seul un serveur peut les régler

1. **Un hôte malveillant peut tricher à sa propre table.** Le serveur doit distribuer les cartes et faire foi.
2. **Le classement et les XP sont falsifiables**, puisqu'ils sont calculés sur le téléphone.
3. **La bankroll est modifiable** par un joueur bricoleur, sur son propre solde seulement.
4. **Deux téléphones peuvent, en théorie, reprendre la même table** quand l'hôte disparaît.
5. **Les données ne suivent pas le joueur** sur un autre téléphone, sauf par une sauvegarde manuelle.
6. **Premier contact entre amis :** la clé est acceptée la première fois. Le code de sécurité de 4 emojis permet de vérifier l'ami.
7. **Historique des mains entre amis :** il s'affiche dans la langue de l'hôte.

## 6. Le chantier en cours : le serveur Cloudflare

Ce choix a été validé par le propriétaire : **Cloudflare Workers + Durable Objects + D1**, offre payante Workers à environ 5 $/mois. Budget : 10 €/mois au début, 25 à 50 €/mois plus tard. Objectif : 500 joueurs simultanés au lancement, 1 000 après des tests de charge.

**Le principe :** GitHub reste la source du code. Cloudflare est relié au dépôt (« Connect to Git ») et déploie automatiquement à chaque `git push`. L'interface reste sur GitHub Pages.

**À construire, dans l'ordre :**
1. **Comptes joueurs (D1) :** identifiant anonyme lié à une clé, pseudo, avatar, XP, bankroll, statistiques, avec une sauvegarde rattachée au compte.
2. **Table de jeu (Durable Object, un par table), connectée par WebSocket :** le serveur mélange et distribue, valide chaque action, gère les pots, les tours, le chrono et les déconnexions, et calcule les résultats. Il n'envoie à chaque joueur que **ses** cartes. Le moteur de règles existant (`dev/src/core/engine.js`, `eval.js`) peut être réutilisé côté serveur.
3. **Bankroll côté serveur :** registre des opérations (crédit initial de 200 €, recharge de 50 € par jour sous 100 €, caves, gains). Le solde est recalculable à partir du registre.
4. **Classement et XP** calculés uniquement par le serveur.
5. **Amis et clubs** stockés sur le serveur (fin des relais MQTT publics).
6. **Bascule progressive :** l'appli utilise le serveur s'il répond, sinon l'ancien mode MQTT.
7. **Tests de charge :** 100, puis 250, 500 et 1 000 joueurs simulés.
8. **Ensuite seulement : le premium** (essai de 10 jours, paiement Paddle ou Lemon Squeezy, cadenas ⭐), puis une publicité discrète si Google l'accepte (le poker en argent fictif compte comme « casino social » chez Google).

**Où en est ce chantier (12/12/2026) :** une **première version fonctionne en local** (étapes 1 à 3 en partie) : comptes invités signés, table qui fait autorité dans un Durable Object (mélange, distribution, validation des actions, pots annexes, chrono, cartes envoyées seulement à leur propriétaire), bankroll en registre dans D1, historique des mains. Testé : ~4 000 mains au hasard sans un jeton perdu, et une partie complète à 3 joueurs contre `wrangler dev` avec bankroll conservée au centime près. **Côté Cloudflare (12/12 au soir) :** le propriétaire a créé son compte et la base D1 « raw3bet » (ID inscrit dans `dev/server/wrangler.toml`). Le serveur crée ses tables tout seul au premier appel. **Il reste au propriétaire :** relier le dépôt GitHub dans Cloudflare (Workers & Pages → Créer → Importer un dépôt, répertoire racine `dev/server`) puis ajouter le secret `AUTH_SECRET`. Il n'a **pas d'ordinateur** : guidez-le sur téléphone (navigateur en « version ordinateur »), une étape à la fois, avec des captures d'écran, en langage très simple. **Pas encore fait :** mise en ligne effective du Worker, branchement de l'appli, tournois, robots côté serveur, XP/classement, tests de charge. Détails, commandes et liste précise : `dev/server/README.md`.

**Ce que le propriétaire devra faire (guidé écran par écran) :**
- créer le compte Cloudflare, activer Workers Paid et relier le dépôt GitHub ;
- plus tard, pour le premium : un statut (par exemple micro-entreprise), un compte Paddle ou Lemon Squeezy, et un avis de juriste ou de comptable (CGV, mention « 18 ans et plus »).

## 7. Autres choses à faire

- **Bêta-test (prioritaire après la réunion de jeudi) :** tout est prêt dans `dev/BETA.md` : 50 inscrits / 15 jours, barème de points, lots en premium façon tournoi, texte d'annonce et règlement rédigés. Reste : formulaires Google, bouton « Signaler un bug », écusson « Bêta-testeur 2026 ».

- **Bêta privée** avec 4 ou 5 amis sur de vrais téléphones. Le propriétaire doit l'organiser ; c'est la priorité côté humain.
- Coach : il reste quelques situations discutables, listées par les testeurs.
- Une longue partie contre des robots débutants rapporte encore beaucoup d'XP.
- Contradiction possible dans le bilan : « tapis payé à raison » à côté de « méfiez-vous des tapis ».
- Historique des mains entre amis dans la langue de chaque joueur (plus simple avec le serveur).

## 8. Historique des notes d'audit

- Testeurs IA simulés (des agents IA jouant un rôle, pas de vraies personnes) : environ 7/10, puis environ 7,5/10 après corrections.
- Audit ChatGPT : 7,7/10. Ses priorités : serveur qui fait foi, classement sécurisé, identité des amis (fait, avec le code de 4 emojis), robots testés à grand volume, parcours débutant (fait, avec le guide).
- Mesure du robot Champion face à l'Expert : environ +10 grosses blindes pour 100 mains sur 12 000 mains à 6 joueurs, et +31 sur 18 000 mains en tête-à-tête.
