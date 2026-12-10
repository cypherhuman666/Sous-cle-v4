# Sous Clé — notes de sécurité (v4.9.0)

Ce document décrit ce que l'appli protège, comment, et ce qu'elle ne protège PAS. Ce n'est pas un audit indépendant :
c'est une revue du code par son auteur assisté d'une IA, avec des tests automatisés dans un navigateur. Pour des données très sensibles,
une relecture par un humain compétent reste recommandée.

## Ce qui est protégé
| Élément | Protection |
|---|---|
| Papiers, textes lus, photos, fiches (base locale) | AES-256-GCM, IV aléatoire par enregistrement, clé non exportable |
| Clé | Dérivée du mot de passe par PBKDF2-SHA256 (600 000 itérations par défaut, 3 000 000 en option « Renforcer »). Jamais enregistrée. |
| Préférences (mode familial, prénom) | Chiffrées avec la clé du coffre (avant la 4.8 elles étaient en clair) |
| Fichiers partagés vers l'appli | Chiffrés dès leur arrivée par le service worker : ECDH P-256 + HKDF + AES-256-GCM, clé éphémère par fichier. Nom, type et contenu ne sont jamais écrits en clair. La clé privée est chiffrée par le mot de passe. |
| Journal d'erreurs | 40 lignes maximum, chiffres masqués, jamais envoyé sans action de ta part |
| Rapport de problème | Relu et envoyé à la main ; chiffres masqués par défaut |
| Verrouillage | Délai réglable (5 min – 4 h, ou à la fermeture). Au verrouillage : clé, données, préférences et mémoire de contexte de l'IA sont vidées ; les lectures IA s'arrêtent. |
| Réseau | CSP stricte : aucune requête hors de l'appli, de Hugging Face (modèle IA) et de l'hébergeur des modules de lecture de photos ; pas de scripts en ligne, pas de formulaires sortants, pas d'images externes |
| Dépôt de fichiers par un site tiers | Refusé (en-tête Sec-Fetch-Site) ; 12 fichiers et 40 Mo par fichier au plus |
| Injection HTML | Tout texte venant d'un document est échappé avant affichage ; la CSP bloque de toute façon les scripts injectés |
| IA | Locale (rien ne sort). Chaque valeur proposée est contrôlée : un montant, un nom ou une date absent du document est rejeté. Pas d'outils, pas de réseau : un document piégé ne peut qu'influencer les champs qu'il remplit. |

## Ce qui n'est PAS protégé
- **Mot de passe faible** : c'est la faille n° 1. PBKDF2 ralentit le devinage mais ne l'empêche pas. Vise ≥ 80 bits (générateur intégré, ou 7 mots tirés au hasard).
- **Téléphone compromis** (logiciel espion, appareil déverrouillé et laissé sans surveillance pendant que le coffre est ouvert).
- **Captures d'écran et presse-papiers** : une appli web ne peut pas les bloquer (pas de FLAG_SECURE).
- **Sauvegardes exportées** : protégées si le coffre est protégé par mot de passe, mais le fichier existe : range-le dans un endroit chiffré et supprime-le des téléchargements.
- **Modules téléchargés (photos, IA)** : ils viennent d'un hébergeur public. L'appli enregistre leur empreinte SHA-256 à l'installation et peut détecter une modification ensuite (Réglages → Contrôle de sécurité → Vérifier les modules), mais ne peut pas savoir si le fichier d'origine était piégé. Remède : héberger ces fichiers avec l'appli (dossier `vendor/`) et retirer l'hébergeur public de la CSP.
- **Métadonnées visibles sans mot de passe** : existence du coffre, nombre et taille approximative des enregistrements, dates de modification.

## Post-quantique
- AES-256 est considéré comme résistant aux ordinateurs quantiques (l'algorithme de Grover réduit seulement la sécurité effective à ~128 bits).
- Les algorithmes menacés sont ceux à clé publique. Il y en a un seul dans l'appli : l'ECDH du dépôt de fichiers partagés. Un fichier n'y reste que le temps de l'import ; le risque « copier maintenant, déchiffrer plus tard » est donc très limité.
- Quand les navigateurs proposeront ML-KEM nativement (à vérifier), le dépôt de fichiers pourra passer en mode hybride. Le partage entre deux téléphones, s'il est ajouté un jour, devra être conçu ainsi dès le départ.

## À tester soi-même avant d'entrer de vraies données
1. Créer un coffre test avec le générateur de mot de passe ; noter le mot de passe.
2. Réglages → Contrôle de sécurité : tout est ✅ sauf ce qui est expliqué.
3. Ajouter un faux papier, verrouiller, ouvrir `Outils développeur → Application → IndexedDB` : les valeurs sont illisibles.
4. Partager un fichier vers Sous Clé : dans `Cache Storage → souscle-inbox`, le contenu est illisible ; l'appli l'ouvre après déverrouillage.
5. Faire une sauvegarde, la restaurer sur un autre navigateur avec le mot de passe.
6. Tester la perte : sans mot de passe, rien n'est récupérable (c'est voulu).
7. Régler le verrouillage, quitter l'appli, revenir : comportement conforme au délai.
