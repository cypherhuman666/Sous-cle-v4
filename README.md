# 🗝️ Sous Clé

**Tes papiers, garanties, tickets, budget et entretien — chiffrés, 100 % sur ton téléphone.**
Pas de compte, pas de serveur, pas de pistage. Application web installable (PWA), qui fonctionne hors ligne.

## Fonctionnalités
- Coffre chiffré **AES-256-GCM** (clé dérivée du mot de passe, jamais stockée), œil pour voir ce qu'on tape
- **Tickets de caisse** : partage un ticket vers Sous Clé → enseigne, date, total, garanties proposées, facture rangée
- Papiers avec lecture des PDF numériques et des **photos** (option installable en un clic)
- **Garanties** (2 ans légale + commerciale), compteur de biens sous garantie, courrier de réclamation
- **Budget** : reste à vivre, enveloppes (Noël, vacances…), prélèvements, droits (LEP), projet de crédit
- **Famille** : anniversaires, idées de cadeaux, animaux
- **Score de préparation**, badges, déblocage progressif des rubriques (désactivable)
- **Corbeille** (30 jours), recherche intelligente, véhicules, assurance habitation
- **Dossier à imprimer / PDF** (sinistre, location…) et **papiers chiffrés pour un proche**
- Export agenda (.ics) avec rappels à 30 jours, 7 jours et 1 jour ; image « mon bilan » à partager
- **Assistant IA local** (option) : Qwen 2.5 via wllama (comme l'appli Mémoire), téléchargé une fois ; chaque action demande confirmation
- Sécurité : CSP stricte, verrouillage automatique, aucune requête réseau hors téléchargement des options

## Déploiement (GitHub Pages)
1. Créer un dépôt public et y déposer **tous les fichiers à la racine** 
2. Settings → Pages → Branch `main` / `(root)` → Save
3. Ouvrir `https://<utilisateur>.github.io/<dépôt>/` et « Ajouter à l'écran d'accueil »

## Options (dans Réglages, un clic chacune)
- **Lecture des photos** (≈ 20 Mo) : téléchargée une fois, désinstallable par une case.
- **Assistant IA** : choisis un modèle (≈ 0,9 à 2,1 Go), télécharge-le une fois, désinstalle-le d'une case.
Rien à ajouter à la main sur GitHub : l'appli télécharge ces modules elle-même.

## Limites connues
- Le partage « vers Sous Clé » fonctionne sur Android (Chrome, appli installée). Sur iPhone, utiliser les boutons « + Ticket ou facture » / « Photographier ».
- Les petits modèles d'IA se trompent : ils proposent, tu valides.
- Mot de passe perdu = données perdues. Fais des sauvegardes.

## Vie privée
Aucune donnée ne quitte l'appareil. Seule exception, uniquement si tu l'actives : le téléchargement unique du modèle d'IA depuis Hugging Face.

## Licence
MIT. Lecture des PDF : [PDF.js](https://mozilla.github.io/pdf.js/) (Apache-2.0). OCR : Tesseract.js (Apache-2.0). IA : Transformers.js (Apache-2.0) ; modèles Qwen2.5 (voir leurs licences).

## Version 4.4.0 — refonte de la lecture des papiers
- **Lecteur universel de fiches de paie** (`paie.js`) : collecte tous les candidats (net, brut, mois, prélèvement à la source, employeur, 13e mois, participation, titres-restaurant, chèques-vacances, cartes cadeaux…), les fait voter selon le libellé et la zone (haut / bas de page), puis vérifie la cohérence (net ≤ brut…).
- **Classement automatique** du papier dès la lecture (fiche de paie, impôts, assurance, logement, santé, contrat, facture) : le formulaire se reconfigure tout seul, le fichier est gardé.
- **IA locale en renfort** : elle ne relit que l'en-tête et le pied de page, seulement pour ce que les règles n'ont pas trouvé ; chaque réponse est contrôlée (un montant, un nom ou une date absent du document est rejeté). Le résultat est rangé dans le post-it ; l'assistant s'appuie ensuite sur les post-it.
- **Rapport de problème** (`rapport.js`) : journal local des erreurs + « Signaler » sur chaque papier + Réglages → Préparer un rapport. Chiffres masqués par défaut, envoi à la main (Partager / Copier / Enregistrer).
- **Téléchargement de l'IA** reprenable (morceaux de 16 Mo), écran maintenu allumé, contrôle de taille avant chargement.
- **Budget** : une fiche par mois, alerte si la dernière fiche est ancienne, fiches sans net signalées, prime/13e mois signalés.

## Version 4.4.1
- Photos : les petites images (captures, fiches téléchargées) sont agrandies avant la lecture (comme une photo prise de près) et lues ligne par ligne ; un message prévient quand l'image est trop petite.
- IA : si le moteur (≈ 5 Mo) a disparu du téléphone, il est retéléchargé automatiquement ; le modèle n'est pas touché. Le moteur n'est plus supprimé avant d'être réinstallé.
- Fiche de paie : « Tr A / Tr 1 » (tranches) n'est plus pris pour des titres-restaurant ; l'employeur n'est plus confondu avec le nom du salarié ; les lignes à 0 € ne sont plus listées.

## Version 4.5.0 — lecture en deux temps
- Les règles locales remplissent le formulaire tout de suite ; l'IA complète ensuite ce qui manque, en arrière-plan.
- Barre de progression + messages d'étape (attente, réveil, lecture, réponse) avec compteur de secondes ; les champs trouvés par l'IA apparaissent un par un (surlignés).
- On peut enregistrer pendant que l'IA travaille : la fiche affiche « ⏳ L'IA complète… », se met à jour toute seule (jamais par-dessus tes corrections) et une notification confirme. Si l'appli est fermée entre-temps, la lecture reprend au déverrouillage.
- Une seule lecture IA à la fois : les suivantes font la queue.

## Version 4.6.0 — mode personnel / familial
- Réglages → Usage : « Personnel » ou « Familial » (un seul coffre pour le couple / la famille : même téléphone, même mot de passe).
- En mode familial chaque papier a un champ « Pour qui ? » (Commun, toi, tes proches de l'onglet Famille), retrouvé automatiquement d'après le nom écrit sur le document ; filtre par personne dans Papiers.
- Budget : une fiche par personne et par mois ; revenu du foyer = somme des moyennes de chaque personne, détail affiché.
- Assurances : nouveau champ « Qui est couvert / garanties » (mutuelle d'entreprise, contrat famille…).
- Lecture IA : bouton « Arrêter l'IA » si elle traîne.
