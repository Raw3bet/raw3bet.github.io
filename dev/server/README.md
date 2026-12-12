# Serveur RAW3BET (Cloudflare Workers + Durable Objects + D1)

État au 12 décembre 2026 : **première version qui fonctionne en local, pas encore en ligne, pas encore branchée sur l'appli.**

## Fichiers
| Fichier | Rôle |
|---|---|
| `src/holdem.js` | Moteur de Texas Hold'em No-Limit qui fait autorité : mélange sécurisé (`crypto.getRandomValues`), blindes/antes, tête-à-tête (bouton = petite blinde), relance minimale, tapis incomplet qui ne rouvre pas les relances, pots annexes, jeton impair, joueurs qui partent en pleine main. `view(T, me)` ne montre que les cartes du joueur `me` (les autres sont `'xx'` jusqu'à l'abattage). |
| `src/eval.js` | Évaluateur de mains (copie de `dev/src/core/eval.js`, même codage des cartes 0..51). |
| `src/auth.js` | Comptes invités : identifiant + jeton signé HMAC-SHA256 avec le secret `AUTH_SECRET`. |
| `src/bank.js` | Bankroll en centimes d'euros fictifs sous forme de **registre** (table `ledger`) : 200 € au départ, recharge 50 €/24 h sous 100 €, débit atomique (refusé si solde insuffisant). |
| `src/index.js` | Le Worker (routes HTTP) + le Durable Object `Table` (une instance par table, WebSocket, chrono d'action 25 s via `alarm`, main suivante après 3,5 s, cave débitée à l'assise, jetons recrédités au départ, historique des mains dans D1). |
| `schema.sql` | Tables D1 : `accounts`, `ledger`, `hands`. |
| `wrangler.toml` | Configuration Cloudflare. `database_id` = base D1 « raw3bet » créée par le propriétaire le 12/12. |
| `test/holdem.test.js` | 400 tables au hasard, ~4 000 mains : aucun jeton créé ni perdu, actions hors tour refusées, cartes cachées, pot annexe exact. |
| `test/e2e.test.js` | Test de bout en bout contre `wrangler dev` : 3 joueurs, jeton falsifié refusé, pseudo piégé nettoyé, cave prélevée, mains jouées, cartes adverses jamais visibles, bankroll totale conservée, recharge refusée au-dessus de 100 €. |

## Routes
- `GET /api/health`
- `POST /api/guest` `{nick}` → `{id, token, balance}`
- `GET /api/me` (en-tête `Authorization: Bearer <token>`)
- `POST /api/refill`
- `POST /api/table` `{seats, sb, bb, buyin (centimes, 0 = sans bankroll), chips}` → `{id}`
- `GET /api/table/:id/ws?token=…` (WebSocket). Messages client : `{t:'sit', seat?}`, `{t:'act', a:'f'|'k'|'c'|'r', to}`, `{t:'leave'}`, `{t:'chat', text}`. Le serveur envoie `{t:'state', me, table, legal, deadline}` à chaque changement, `{t:'err', e}` sinon.

## Lancer en local
```bash
cd dev/server
npm install
echo 'AUTH_SECRET="un-secret-local"' > .dev.vars
# dans wrangler.toml, mettre temporairement un database_id quelconque (ex. 00000000-0000-0000-0000-000000000000)
npx wrangler d1 execute raw3bet --local --file=schema.sql
npx wrangler dev --local --port 8787
node test/holdem.test.js        # moteur seul
node test/e2e.test.js           # serveur complet (wrangler dev doit tourner)
```
Résultats au 12/12 : `holdem.test.js` OK (4 018 mains, 1 581 avec pot annexe) ; `e2e.test.js` OK (6 mains, 600 jetons conservés, 600,00 € de bankroll totale conservés).

## Mise en ligne (à faire par le propriétaire, guidé)
1. Créer un compte Cloudflare, activer **Workers Paid** (5 $/mois).
2. `npx wrangler d1 create raw3bet` → copier le `database_id` dans `wrangler.toml`.
3. (Plus nécessaire : le serveur crée lui-même ses tables au premier appel, voir `ensureSchema` dans `src/index.js`. `schema.sql` reste comme référence.)
4. `npx wrangler secret put AUTH_SECRET` (une longue chaîne aléatoire, jamais dans le dépôt).
5. Dans le tableau de bord Cloudflare : Workers → le worker → Settings → Build → **Connect to Git** → dépôt `Raw3bet/raw3bet.github.io`, dossier racine `dev/server`. Ensuite chaque `git push` déploie tout seul.

## Reste à faire (dans l'ordre conseillé)
1. **Brancher l'appli** (`dev/src/multi.js`, `club.js`) : si le serveur répond, les parties entre amis et les tables ouvertes passent par lui ; sinon, repli sur l'ancien mode MQTT. Le client doit seulement afficher `state` et envoyer `act`.
2. Récupérer un compte existant sur un autre appareil (code de récupération ou lien), lier les amis et clubs au compte serveur.
3. Tournois / Sit & Go côté serveur (structure de blindes, places payées, prix crédités par le registre), recaves et add-ons des parties privées.
4. Tables « 🤖 Robots » : faire jouer les robots dans le Durable Object (porter `dev/src/brain.js` / la politique PROK).
5. XP et classement calculés uniquement par le serveur (à partir de la table `hands`).
6. Limitation de débit (création de comptes, messages de chat), reconnexion automatique côté client, nettoyage des tables vides.
7. Tests de charge : 100, 250, 500 puis 1 000 joueurs simulés (script à écrire à partir de `e2e.test.js`), mesure du coût réel.
8. Premium (essai 10 jours, Paddle/Lemon Squeezy) — seulement après tout le reste.

## Points d'attention connus
- Le test « action hors tour » du e2e est conditionnel (dépend du timing) ; le refus est garanti par `holdem.test.js`.
- `view()` renvoie l'identifiant de compte des joueurs (pas secret, mais on pourrait le remplacer par un numéro de place).
- Arrondi au départ : les jetons sont reconvertis en centimes à la baisse (écart de quelques centimes maximum par session).
