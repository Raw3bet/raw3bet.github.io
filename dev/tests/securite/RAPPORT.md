# RAW3BET : rapport du groupe Sécurité (Yasmine et Rachid), 12-13 décembre 2026

Testé par un agent IA. Les tests ont été faits avec Playwright et Chromium sur l'appli FR (http://localhost:8766) et le relais local aedes (ws://localhost:8883). J'ai aussi écrit un **client MQTT « attaquant » en Node** (`mq.js`), qui sait signer des messages en ECDSA P-256 exactement comme l'appli (`sign.js`). Je n'ai modifié aucun fichier de l'appli.
Scripts : `/tmp/claude-0/s/645033915674/scratchpad/team2/securite/` (t0 à t5). Captures : `/tmp/claude-0/s/645033915674/scratchpad/team2/securite/shots/`.

> **Interruption :** les serveurs sont tombés pendant la session. Ils ont été relancés par le coordinateur à 14 h 35 UTC, puis les tests de déni de service (t5b, t5c) ont été rejoués. Les points marqués **DÉDUIT** viennent de la lecture du code.

## 1. Ce qui a été réellement fait
- **t0** : ce qui est accessible depuis la page (frWrap, frSend et clEnc ne le sont pas ; frMq, cbLoad et frOpen le sont), présence d'une CSP (**aucune**) et du service worker.
- **Espion `spy.js`** : un seul abonnement au joker `#` sur le relais. Il reçoit tous les messages conservés de tous les joueurs : 183 statistiques, 179 lignes du classement, 133 présences d'amis, **65 sauvegardes**, les fiches de clubs (nom, membres, identifiants, clés) avec leurs résultats, les demandes d'amis en attente (qui ajoute qui), et les tables actives en direct.
- **t1** : XSS stockée via l'avatar d'un joueur rencontré à une table (1 victime, 1 attaquant MQTT). **Prouvée.**
- **t2** : usurpation d'un ami (Alice, Bob, attaquant MQTT). Premier essai : échec, car la vraie présence de Bob avait été reçue avant. Second essai, avec la présence de Bob écrasée au préalable : **réussi.**
- **t3** : intrusion dans une table privée dont le code a été lu par l'espion (hôte, intrus et espion). Vérification de l'ancienne faille S1. **Prouvé.**
- **t4** : club (Alice dans le navigateur, « Malo » en client MQTT signé) : faux résultat publié par un membre, faux résultat publié par un non-membre, ajout d'un faux membre, renommage du club par un non-créateur.
- **t5, t5b, t5c** : déni de service (JSON invalide, message de 8 Mo, présence de 2 Mo, 300, 3 000 et 20 000 faux joueurs sur une table, 1 000 fausses demandes d'ami signées).
- Lecture du code : friends.js, club.js (rejoindre une table, instantanés signés, clEnc et clDec, Sit & Go des tables ouvertes), sa.js (relais), cloud.js (classement, sauvegarde), multi.js (bankroll), exo.js (XP des quiz), sw.js.
- Aucune partie de poker n'a été jouée jusqu'au bout. Le groupe ne mesure pas de progrès de jeu.

## 2. Avis des personnages
**Yasmine (sécurité applicative) : peut-être, mais pas en l'état.** Le cœur du jeu reste solide : l'état de l'hôte est signé, les cartes sont chiffrées par joueur et le poker mental est en place. La correction de S1 est réelle. En revanche, les nouveautés (amis, clubs, joueurs rencontrés) ont rouvert la porte : une **XSS stockée qui s'exécute vraiment** (je n'en avais trouvé aucune la dernière fois), et une signature ECDSA facile à contourner au premier contact. Il manque toujours une CSP qui aurait bloqué la XSS.

**Rachid (pentesteur, triche entre joueurs) : non, pas tant que les points 1 à 3 ne sont pas corrigés.** Avec un seul abonnement `#`, je vois qui est ami avec qui, qui joue à quelle table privée et avec quel code, et je peux m'y asseoir. Je peux prendre la place d'un ami dans le téléphone de quelqu'un, gonfler mon classement de club, et figer l'onglet d'une table avec seulement 300 faux joueurs. Je n'ai pas réussi à voir les cartes des autres ni à jouer à leur place (le code les protège bien), mais je n'ai pas pu tester en direct un hôte modifié.

## 3. Progrès mesurés
Sans objet (groupe sécurité).

## 4. Bugs (hors sécurité)
| Gravité | Page | Reproduction | Attendu | Observé |
|---|---|---|---|---|
| Bloquant | Table entre amis | Envoyer 300 messages de présence de faux joueurs sur `pokerclubfr7/v1/c-<code>` (t5b) | L'appli ignore ou limite les faux joueurs | L'onglet de la victime est figé **environ 40 s** (300 faux joueurs), **plus de 45 s** (3 000) et **plus de 100 s** (20 000). Voir F6 |
| Détail | Salle d'attente | Pseudo de l'hôte avec `<img…>` | Pseudo affiché en texte | Correct, mais coupé à 16 caractères (« <img src=x onerr ») : acceptable |

## 5. Failles de sécurité et triche

Légende : **PROUVÉE** = reproduite avec Playwright et le client MQTT. **DÉDUITE** = lue dans le code, non rejouée.
« Sans serveur » = corrigeable dans l'appli actuelle. « Serveur » = demande le futur serveur Cloudflare (Workers, Durable Objects).

### F1. XSS stockée via l'avatar d'un « joueur rencontré » — **CRITIQUE — PROUVÉE** (t1, shots/xss_met.png)
- **Cause :** friends.js l.67, `frRow(f,'met')` : `data-av="${f.av||0}"` n'est **pas échappé**. `f.av` vient de `hu-met`, qui est rempli par `frMetTick()` (l.61) avec `q.av` lu dans la présence **non signée** de n'importe quel pair de la table (`CL.r.peers()`).
- **Reproduction :** la victime crée une table (code 6890). L'attaquant, sans navigateur, publie chaque seconde sur `pokerclubfr7/v1/c-6890` :
  `{"from":"atk00001","k":"p","p":{"app":"club1","cid":"cidatk01","uid":"atkatk01","nick":"Gentil","av":"\"><img src=x onerror=\"window.__XSS=1;document.title='PWNED '+localStorage.getItem('hu-did')\">"}}`
  La victime ouvre « Mes amis » : **le JS s'exécute** (titre = « PWNED j7wni9… », son identifiant d'appareil). **Après rechargement de l'appli, il s'exécute encore** : la charge reste dans `hu-met` (20 entrées gardées).
- **Impact :** exécution de code complète dans l'appli de la victime. L'attaquant peut lire et effacer sa progression et sa sauvegarde (y compris le code de sauvegarde `hu-bk`), utiliser sa clé de signature (IndexedDB) pour envoyer des messages d'ami ou de club signés **en son nom**, l'inviter à des tables, ou se propager à ses amis et clubs (**ver possible** : le script change son propre avatar et se recopie à chaque table). L'attaquant n'a même pas besoin d'être assis : il lui suffit de connaître un code de table (voir F3), et il peut arroser les 5 000 codes possibles.
- **Correction (sans serveur, urgente) :** `data-av="${frEsc(String(f.av||0))}"`. Valider l'avatar partout où il entre : `av = FACES.all.includes(av) ? av : 'a0'`, déjà fait dans cloud.js, à faire aussi dans frMetTick, frIn, cbMerge, cbJoin et la présence. Ajouter une **CSP** sans `unsafe-inline` pour les scripts (scripts en fichier ou avec nonce, `connect-src` limité aux relais), ce qui bloque `onerror=`. Purger `hu-met` des valeurs invalides au démarrage, pour les victimes déjà touchées.

### F2. Usurpation d'un ami au premier contact (contournement de la signature ECDSA) — **HAUTE — PROUVÉE** (t2, shots/tofu_invite.png)
- **Cause :** la clé d'un ami est retenue au premier message valide reçu (« TOFU », `frKeyOk`, l.14). Or la présence `f/p/<uid>` est un **message conservé que n'importe qui peut écraser**, et `frWatch` accepte sa clé dès qu'Alice a ajouté le code (l.30). L'identifiant d'un joueur est public (code ami, fin des topics, joueurs rencontrés).
- **Reproduction :** l'attaquant publie une présence conservée sur `f/p/<uid de Bob>`, signée par **sa** clé. Alice entre le code de Bob. Résultat :
  - Chez Alice, la fiche de Bob passe tout de suite en « ami » (st `ok`) avec la **clé de l'attaquant**.
  - Le vrai Bob accepte la demande : il croit être ami avec Alice, mais tous ses messages sont désormais ignorés chez elle (« un autre appareil se fait passer pour cet ami », l.34).
  - L'attaquant, sous le nom de Bob, change le nom affiché en « Bob (vrai) » et envoie une invitation : Alice voit « **Bob vous invite à sa table — Table 7777 — Rejoindre** ».
- Variante (déduite) : une fausse demande `req` avec `from = uid de n'importe qui` et le nom de son choix. Si la victime accepte, elle lie l'identité à la clé de l'attaquant.
- **Impact :** attirer quelqu'un à une table piégée (où F1 s'applique), couper deux amis, se faire ajouter à un club.
- **Ce qui résiste (testé) :** une fausse acceptation signée par une autre clé, une fois la vraie clé connue (1er essai de t2), est bien rejetée. Le champ `to` est dans la partie signée, donc on ne peut pas le modifier.
- **Correction :** sans serveur, mettre la clé publique (ou son empreinte de 8 octets) **dans le code ami et le lien `#ami-`** (par exemple `#ami-<uid>.<empreinte>`) : la clé est alors vérifiée dès le départ, sans premier contact aveugle. Ne pas lier la clé depuis la présence. Afficher une alerte si la clé change. Avec le serveur, faire d'un Worker le registre « uid → clé publique » (premier enregistrement, interdiction d'écraser), et n'autoriser l'écriture sur `f/p/<uid>` et `f/i/<x>/<uid>` qu'au propriétaire de l'uid (jeton signé).

### F3. Les tables privées ne sont pas privées — **HAUTE — PROUVÉE** (t3, shots/intrus_table_privee.png)
- **Cause :** un code de table compte seulement 4 chiffres (`5000 + random*5000`, club.js l.301, soit 5 000 valeurs). Le topic est `pokerclubfr7/v1/c-<code>`, et le relais accepte les jokers. En plus, **la présence de chaque joueur publie son code de table (`tb`) en clair**, dans un message conservé lisible par tous.
- **Reproduction :** l'espion s'abonne à `pokerclubfr7/v1/+` et voit « 8677, 5436 ». L'hôte a créé une « 🔒 Table privée » 5436. L'intrus tape 5436 dans Rejoindre : il est **assis tout de suite**, et l'hôte voit « 2 joueurs à la table · prêt à lancer ».
- **Impact :** n'importe qui s'invite à une partie entre amis, lit le chat et le vocal, et peut gêner ou servir de point d'entrée à F1 et F6. L'hôte peut l'exclure, mais rien ne l'avertit qu'il s'agit d'un inconnu.
- **Correction :** sans serveur (partielle), utiliser des codes plus longs (8 caractères ou plus), retirer `tb` de la présence publique (l'envoyer **chiffré** à chaque ami, avec sa clé ECDH), faire valider chaque nouvel arrivant par l'hôte, et chiffrer le topic de la table avec une clé dérivée d'un secret du lien d'invitation. Avec le serveur, des salles Durable Objects, sans joker, et une entrée soumise à un jeton d'invitation.

### F4. Confidentialité : tout le relais est lisible — **HAUTE (RGPD) — PROUVÉE** (espion)
Un seul abonnement `#` donne : le graphe social (`f/i/<to>/<from>` : qui a ajouté qui), la présence de chacun (pseudo, avatar, en ligne ou non, table et rôle d'hôte), les fiches complètes des clubs (nom, membres, uid, clés, résultats en euros fictifs), le classement avec l'**identifiant complet de l'appareil** (`lb/<hu-did>`), et les statistiques par appareil (`st/<did>`). Sur les relais publics en production, n'importe qui peut collecter tout cela sans être vu. Certains anciens messages conservés sont encore en clair et non signés (présences et clubs d'avant la signature).
**Correction :** avec le serveur, des topics accessibles seulement aux destinataires et aucun joker. Sans serveur, chiffrer les messages d'amis (ECDH) et la présence, utiliser des noms de topics hachés, et ajouter une page Confidentialité.

### F5. Clubs : un membre peut falsifier le classement et créer de faux membres — **MOYENNE — PROUVÉE** (t4, shots/club_faux_resultat.png)
- Résultat publié par un **non-membre** : rejeté (correct). Renommage par un non-créateur : rejeté (correct).
- **Un membre (Malo) publie un résultat sans qu'aucune partie ait eu lieu** (`Malo +5000 / Alice −5000`) : **accepté**, et il entre dans le classement du club. Rien ne vérifie que l'auteur était l'hôte de la partie `g`, que la somme fait 0, ni que la partie a existé. Un membre peut aussi publier d'avance le même `g` qu'une vraie soirée pour bloquer le vrai résultat (déduit).
- **Malo ajoute un faux membre « Victor » (uid `victim01`) avec la clé de Malo** : **accepté**. Malo peut donc ensuite signer « en tant que Victor », et le vrai joueur victim01 sera rejeté s'il rejoint le club. De même, n'importe quel membre peut fixer la clé d'un membre qui n'en a pas encore (cbMerge l.143).
- **Correction (sans serveur) :** n'accepter une clé de membre que de la part du membre lui-même (message `join` signé par sa clé) ou du créateur. Pour un résultat, exiger que `by` soit l'hôte signataire de l'état final de la partie, joindre le dernier état signé et la somme nulle, et faire contre-signer par au moins un autre joueur. Avec le serveur, la soirée est arbitrée par un Durable Object qui publie lui-même le résultat.

### F6. Déni de service : 300 faux joueurs figent l'onglet, des demandes d'ami en masse — **HAUTE — PROUVÉE** (t5, t5b, t5c)
- JSON invalide, `[` répété 100 000 fois, message de chat de 8 Mo et présence de 2 Mo : **aucune erreur**, latence de 1 ms. C'est bien géré.
- Faux joueurs sur une table (t5b, mesures de latence de la page) : **300** messages envoyés d'un coup figent l'onglet environ 40 s (plus de 20 s à t+2 s, encore 18,6 s à t+6 s, normal à t+15 s). **3 000** : plus de 20 s de blocage à chaque mesure. **20 000** (t5) : plus de 100 s, le script a été coupé. Un attaquant qui renvoie 300 messages toutes les 30 s rend donc la table **injouable en continu**. Cause probable (code) : chaque nouveau pair déclenche `fire()` et un nouvel affichage complet de la table, sans limite de pairs (sa.js `saRoom`).
- **1 000 fausses demandes d'ami** signées par une seule clé jetable, avec des `from` inventés (t5c) : **973 sont stockées** dans `hu-friends` (159 ko), le badge affiche « 973 », « Mes amis » s'ouvre en 600 ms et la liste devient inutilisable (shots/dos_amis.png). Il n'y a aucune limite (frIn l.38). `FRSEEN` grossit sans limite. Un message vide conservé suffit à effacer n'importe quelle demande d'ami en attente (`f/i/<to>/<from>`).
- **Correction (sans serveur) :** limiter à environ 12 pairs par salle (ignorer le reste), limiter le débit par `from`, regrouper les affichages, plafonner à 50 demandes reçues et à 20 000 caractères par message dans `saRoom`. Avec le serveur, une limite de débit par connexion et une taille maximale par message.

### F7. Sauvegardes et classement effaçables par tous — **HAUTE pour les sauvegardes — DÉDUITE** (topics vus par l'espion, effacement non exécuté pour ne pas gêner les autres groupes)
- L'espion voit les 65 topics `bk/<hash>`. Publier un message vide conservé sur chacun **efface la copie en ligne de tous les joueurs** (le contenu reste illisible : AES-GCM avec un code de 60 bits, ce qui est correct). Même chose pour `lb/+` (tout le classement) et `st/+`.
- Classement (ancienne S2) : **inchangé**. Il n'est pas signé, `hu-prog.xp` est modifiable localement, et le pseudo réservé « RAW3BET » n'est vérifié que chez l'émetteur.
- **Correction :** avec le serveur, stocker les sauvegardes et le classement dans KV ou D1 derrière un Worker (écriture réservée au propriétaire du jeton, aucune suppression anonyme) ; pour le classement, une XP vérifiée côté serveur ou au moins signée avec un plafond quotidien. Sans serveur, prévenir le joueur que la sauvegarde en ligne peut disparaître et mettre en avant la sauvegarde en fichier (déjà présente).

### F8. Hôte usurpé au moment où l'on rejoint, et hôte malveillant — **MOYENNE — DÉDUITE**
- clubSnap (club.js l.262-271) : quand on rejoint une table sans avoir encore d'hôte de confiance (`C.trust` vide), le **premier instantané correctement auto-signé** désigne l'hôte, quel que soit son signataire. Un espion qui publie tout de suite un faux état signé par sa propre clé sur `c-<code>` peut donc devenir « l'hôte » aux yeux du nouvel arrivant. Les actions de celui-ci sont alors chiffrées pour l'attaquant, et sa table est fausse.
- Ancienne S3, toujours valable : c'est l'hôte qui choisit le poker mental (`clMpCheck` ne fait rien si `s.mp` est absent). Un hôte modifié distribue lui-même et voit toutes les cartes.
- Correction : sans serveur, épingler la clé de l'hôte dans le lien d'invitation, comme pour F2, refuser une main sans `mp` et afficher « distribution non sécurisée ». Avec le serveur, un Durable Object qui fait la donne ou arbitre le poker mental.

### F9. Points de moindre gravité
- **Fausses demandes de revanche (Faible, déduit)** : l'évènement `rv` (friends.js l.123) accepte n'importe quel `peer` déclaré et un nom libre, même sans être assis. Un espion peut afficher « Paul, Marie veulent une revanche ! ». À corriger : ne compter que les `cid` assis, avec une action signée.
- **Rejeu (Faible, déduit)** : il n'y a pas de nonce. Un ancien message `del` signé, enregistré par un espion, peut être rejoué si les deux amis se ré-ajoutent plus tard (`del` n'a **aucun contrôle d'âge**). Les `req`, `acc` et `inv` sont rejouables pendant leur fenêtre (14 jours et 3 heures). La modification du topic est sans effet, et le champ `to` est protégé par la signature.
- **Chat (Faible, ancienne S4)** : le pseudo n'est toujours pas lié à la clé. Affichage en texte, donc sans risque d'injection.
- **clEnc et `{plain}` (Faible)** : les cartes ne partent **jamais** en clair (l.242 sans `okPlain`, et clDec refuse `plain` côté invité l.274), ce qui est conforme. Mais `clSendA` (l.294) passe encore `okPlain=true` pour les **actions** de l'invité. L'hôte les refuse si le siège a une clé (l.249), mais les accepte pour un siège sans clé. À corriger : supprimer `okPlain` partout.
- **Bankroll, XP, missions (attendu, déduit)** : tout est dans le localStorage (`hu-bank`, `hu-prog`), donc modifiable à volonté par le joueur lui-même. Les quiz ne sont pas illimités en pratique : l'XP est divisée par 2 après 5 quiz par jour et par 10 après 10 (exo.js l.106). Mais cela ne vaut que localement. Il n'y a aucun effet sur l'argent des autres joueurs, seulement sur le classement (F7). Dans les tables ouvertes, la bankroll et l'inscription au Sit & Go sont déclaratives : le remboursement (« Se désinscrire (remboursé) ») est crédité localement, et un client modifié peut se rembourser sans s'être désinscrit (déduit, non testé).
- **Service worker** : il met en cache seulement la même origine en GET, et `index.html` est récupéré en `no-store` : c'est correct. **CSP : aucune** (vérifié). Liens `#ami-` et `#c-` : format validé par une expression régulière (`[a-z0-9]{8}`, `{4,10}`), pas d'injection. Le code de table est inséré tel quel dans `innerHTML` (l.198, l.204), mais il est toujours validé avant : risque faible.
- **Ancienne S1 (pseudo de l'hôte)** : **CORRIGÉE et PROUVÉE** (t3). Le pseudo s'affiche en texte (`ctEsc`), aucune balise `img` n'est créée chez l'invité, aucune boîte de dialogue.

## Ce qu'il faut absolument faire avant ou pendant la mise sur serveur
**Avant toute mise en ligne (sans serveur, quelques heures de travail) :**
1. Corriger F1 : échapper `data-av`, valider tous les avatars avec `FACES.all.includes`, purger `hu-met`. Puis rechercher systématiquement tout `${…}` reçu d'un autre joueur et inséré dans `innerHTML` ou dans un attribut.
2. Ajouter une **CSP** stricte (`script-src 'self'` ou avec nonce, pas de `onerror` en ligne, `connect-src` limité aux relais et au futur Worker, `img-src 'self' data:`).
3. Retirer `tb` de la présence publique et allonger les codes de table (F3).
4. Mettre l'empreinte de la clé dans le code ami et le lien (F2), et ne plus lier une clé depuis une présence.
5. Limiter le nombre de pairs, le débit et la taille des messages dans `saRoom` et `frIn` (F6). Supprimer `okPlain` dans clSendA.

**Avec le serveur Cloudflare (Workers et Durable Objects) :**
6. Abandonner les relais MQTT publics. Utiliser des WebSockets vers un Durable Object par table, par club et par boîte d'amis, **sans joker**, avec une authentification par jeton signé lié à la clé de l'appareil.
7. Registre « uid → clé publique » côté serveur, écriture réservée au propriétaire pour la présence, les demandes et les sauvegardes, aucune suppression anonyme (F2, F4, F7).
8. Classement et résultats de club calculés ou contresignés par le serveur (F5, F7), avec une limite de débit par connexion (F6).
9. À terme, un arbitre serveur pour la donne ou le poker mental (F8), et une page Confidentialité (RGPD).

## 6. Comparaison avec le rapport précédent
| Ancien | Statut |
|---|---|
| S1 injection du pseudo de l'hôte | **Corrigée** (prouvé) |
| S2 classement falsifiable | **Non corrigée** (code inchangé) ; en plus, effacement de masse possible (F7) |
| S3 hôte malveillant ou poker mental optionnel | **Non corrigée** (déduit), avec en plus F8 (hôte usurpé au moment de rejoindre) |
| S4 usurpation du pseudo dans le chat | Non corrigée (faible) |
| Pas de CSP | **Non corrigé** |
| **Régressions et nouveautés** | Les fonctions Amis, Clubs et Joueurs rencontrés introduisent **F1 (XSS stockée exécutée : régression majeure)**, F2, F5 et une fuite des codes de table par la présence (F3, F4) |

## 7. TOP 5 des améliorations
1. Corriger la XSS F1 et ajouter une CSP.
2. Empreinte de clé dans le code ami et le lien d'invitation (F2, F8).
3. Codes de table longs et présence sans code de table (F3).
4. Limites de pairs, de débit et de taille sur le relais (F6).
5. Passer sur le serveur Cloudflare sans jokers, avec un registre de clés et un classement côté serveur (F4, F5, F7).

## 8. Notes
- Yasmine : **4/10** (avant : 7/10). La crypto du jeu est bonne, mais il y a une XSS stockée exécutable, toujours pas de CSP, et une signature contournable au premier contact.
- Rachid : **4/10** (nouveau). Pas de vol de cartes, mais intrusion dans les tables privées, usurpation d'ami, faux résultats de club, gel d'onglet et pluie de demandes d'ami, tout cela prouvé.
- **Note du groupe : 4/10.** Note précédente du groupe Web et Sécurité : 7,5/10 (7/10 pour la partie sécurité de Yasmine).

## Ce qui n'a pas été testé
F7 et F8 en direct, rejeu réel, remboursement en double au Sit & Go, version EN/ES, hôte modifié qui n'utilise pas le poker mental. 
