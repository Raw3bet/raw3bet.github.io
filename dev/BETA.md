# Bêta-test RAW3BET — plan, annonce et règlement

Décidé avec le propriétaire le 12/12/2026. À lancer **après** la réunion de jeudi et la correction des premiers bugs.

## Le plan
- **50 inscrits** pour garder environ **30 testeurs actifs**. Durée : **15 jours**.
- Recrutement : entourage d'abord, puis forum Club Poker (clubpoker.net), groupes Facebook de home games, serveurs Discord de poker francophones, Reddit, TikTok/Instagram (courte vidéo de l'appli). **Toujours demander la permission à l'administrateur** avant de poster.
- Outils gratuits : un **formulaire Google d'inscription** (pseudo, e-mail, modèle de téléphone, case « J'accepte le règlement »), un **formulaire Google « Signaler un bug »** (avec capture d'écran), et si possible un **petit Discord** de la bêta (annonces, classement chaque semaine).
- Données personnelles : les e-mails servent **uniquement** à la bêta et aux lots ; suppression sur simple demande, et à la fin de la bêta pour ceux qui le souhaitent.

## Le barème (les retours comptent plus que le temps passé)
| Action | Points |
|---|---|
| Bug grave confirmé (partie bloquée, argent fictif faux, plantage) | 30 |
| Bug moyen confirmé | 15 |
| Petit bug (texte coupé, faute, affichage) | 5 |
| Idée d'amélioration retenue | 10 |
| Questionnaire de fin de bêta rempli | 20 |
| Jouer au moins 5 jours différents (capture de « Ma progression » au début et à la fin) | 20 |
| Chaque mode essayé (IA, tables ouvertes, entre amis, tournoi, quiz, calculateur, exercices, profil) | 2 par mode, max 16 |
| Note moyenne en hausse entre le début et la fin | 10 |

Un même bug ne compte qu'une fois : pour **le premier** qui le signale avec une capture. Le propriétaire valide chaque bug. Les statistiques de l'appli ne servent que d'indice (sans serveur, elles sont modifiables sur le téléphone).

## Les lots (structure de tournoi)
| Place | Lot |
|---|---|
| 1er | 1 an de premium + titre « Bêta-testeur fondateur » |
| 2e – 3e | 6 mois de premium |
| 4e – 10e | 3 mois de premium |
| 11e – 20e | 1 mois de premium |
| Tous ceux qui ont au moins 20 points | 2 semaines de premium |
| Tous les bêta-testeurs | écusson « Bêta-testeur 2026 » visible dans l'appli, pour toujours |

Uniquement du premium : **jamais d'argent, de cadeau matériel ni d'euros fictifs**. Le premium n'existe pas encore : les lots seront activés à sa sortie (à dire clairement).

## Texte d'annonce (prêt à poster)
> 🃏 **Recherche 50 bêta-testeurs pour RAW3BET, une appli de poker gratuite**
>
> Je développe RAW3BET, une appli de Texas Hold'em **100 % gratuite, en argent fictif** (aucun argent réel, rien à acheter). On peut :
> • s'entraîner contre des IA du débutant au champion, avec un **coach qui note chaque décision** ;
> • jouer **entre amis** sur son téléphone (cash game ou tournoi, bilan de « qui doit combien à qui » à la fin) ;
> • rejoindre des **tables ouvertes** et des Sit & Go ;
> • progresser avec des quiz, des exercices et des statistiques.
>
> Je cherche **50 testeurs pendant 15 jours** pour jouer, chercher les bugs et donner leur avis.
> 🏆 Un **classement** récompense les meilleurs testeurs : jusqu'à **1 an de premium offert** à la sortie, et tous les participants reçoivent l'écusson « Bêta-testeur 2026 ».
>
> 📲 L'appli : https://raw3bet.github.io (s'installe sur Android et iPhone, sans store)
> ✍️ Inscription : [LIEN DU FORMULAIRE]
>
> Merci d'avance, et bonnes parties !

## Règlement (une page)
**Bêta-test RAW3BET 2026 — Règlement**
1. **Organisateur :** RAW3BET (projet indépendant). Contact : [ADRESSE DE CONTACT].
2. **Durée :** du [DATE] au [DATE] (15 jours).
3. **Participation :** gratuite, sans aucun achat. Ouverte aux personnes majeures. Inscription par le formulaire ; nombre de places limité à 50.
4. **Ce qui est demandé :** utiliser l'appli, signaler les bugs avec une capture d'écran par le formulaire « Signaler un bug », proposer des améliorations, remplir le questionnaire final.
5. **Points :** selon le barème publié. Un bug n'est compté qu'une fois, au premier qui le signale. L'organisateur décide seul si un bug est confirmé et de sa gravité.
6. **Lots :** uniquement des durées d'abonnement premium à RAW3BET, selon le classement final, et l'écusson « Bêta-testeur 2026 ». Aucun lot n'est échangeable contre de l'argent. Le premium n'existe pas encore : les lots seront activés à sa sortie.
7. **Triche :** toute tentative de fausser le classement (faux bugs, comptes multiples, statistiques modifiées) entraîne l'exclusion.
8. **Argent fictif :** les euros de l'appli sont fictifs, sans valeur, ne s'achètent pas et ne s'échangent pas.
9. **Données personnelles :** pseudo et e-mail servent uniquement à la bêta et à l'envoi des lots. Suppression sur simple demande à [ADRESSE DE CONTACT].
10. **Participer** vaut acceptation de ce règlement.

## Reste à faire (pour l'équipe qui reprend)
1. Créer les deux formulaires Google et remplacer [LIEN DU FORMULAIRE] / [ADRESSE DE CONTACT] / [DATE].
2. Ajouter dans l'appli un bouton **« 🐞 Signaler un bug »** (accueil + menu Options à table) qui ouvre le formulaire.
3. Ajouter l'écusson **« Bêta-testeur 2026 »** (`dev/src/progress.js`, liste des badges ; attribution par un code de bêta à saisir, par exemple).
4. Tenir le classement (un tableur suffit) et le publier chaque semaine.
5. Faire relire le règlement par une personne compétente avant le lancement si possible.
