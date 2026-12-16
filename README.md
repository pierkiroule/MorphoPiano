# pianOrizon•°

**Libérez le potentiel de votre piano numérique.**

pianOrizon transforme le piano numérique en un espace d'exploration sonore et visuelle. Un seul pianiste, aucune improvisation autonome. Pas de grille rythmique obligatoire ni de studio multipiste.

## Quatre espaces

- **Labo — O•°** : fusion de deux Orizons, variation des traits MIDI, deux timbres natifs distincts si disponibles. Les créations enregistrées peuvent devenir parents à leur tour.
- **Orizons — O•°** : six identités sonores et six horizons Canvas 2D associés. Velours / Velvet, Mercury, Prism, Obsidian, Bloom, Nebula. Jeu libre, comparaison original / morphose, pédale centrale et oscillateur. Le mix commande simultanément l'immersion visuelle du disque vers la ligne Sunset.
- **Traces** : mémoire locale MIDI dès les premières notes. Conserver, réécouter, changer d'Orizon, réenregistrer, découper, dupliquer, déplacer et corriger. Une seule ligne temporelle, sans quantification imposée. L'édition détaillée est repliée.
- **Éditions** : rejouer les traces sur le piano et capturer son audio USB sans retour logiciel. Choisir une trace ou une œuvre complète, puis façonner le son hors ligne et comparer la capture brute au master avant de l’exporter en WAV PCM 24 bits, MP3 et vidéo portrait. MP4 si le navigateur l'encode, WebM sinon. La vidéo est régénérée à partir des événements MIDI et de la sculpture, sans nouvelle relecture matérielle. Aucun encodage en live.

## Jouer

Connecter le CLP-825 via USB TO HOST. Si le navigateur a déjà accordé Web MIDI, la détection démarre automatiquement ; sinon, un clic sur Connecter suffit. L’application sélectionne une paire Yamaha non ambiguë, ouvre les ports, envoie Local Control OFF (CC122 sur canal 1), puis configure le moteur natif. Elle tente Local Control ON à la fermeture normale ; après arrachement du câble, réactiver Local Control manuellement si nécessaire (DEMO/SONG + PIANO/VOICE, B3). CC122 est reconnu dans la table MIDI officielle, mais son exécution n’est pas acquittée. Les cas de ports multiples ou génériques nécessitent une sélection manuelle. Le clavier transmet sur le canal 1 et les autres canaux d'entrée sont ignorés. Le moteur matériel rejoue les notes sur les canaux 2 (CFX original), 3 (Orizon), 4 (cordes), 5 (échos), 6 (deuxième timbre hybride). La pédale centrale CC66 pilote un oscillateur à maintien : le mix oscille progressivement entre Original et Orizon pendant l’appui, se fige au relâchement et reprend au même endroit en sens inverse au prochain appui (logique Pianobasique : courbe progressive, durée aller par défaut 8 s, réglable de 2 à 20 s). L'oscillateur continu à l'écran utilise le même moteur et la même durée. La pédale forte CC64 transmet le sustain. Aucun clavier virtuel, aucun synthétiseur logiciel, aucune entrée audio ouverte pendant le jeu. Ne pas utiliser d'autres apps sur ces canaux.

La mémoire s'active dès la première note et reste dans l'application. Conserver ou effacer une prise, ou passer dans Traces après avoir relâché les touches et le sustain pour conserver la prise. La déconnexion termine également la prise. Les traces sont sauvegardées localement. Une œuvre contient au plus 60 clips et 10 minutes ; le fichier .morpho.json conserve les notes, pédales et automatisations, tandis que le MIDI standard transporte les notes et le sustain. Les clés locales historiques et le format de fichier restent compatibles. L'export fichier permet de conserver d'autres œuvres.

## Produire une édition

Dans Éditions, l'entrée audio USB identifiable est présélectionnée automatiquement. Si le navigateur masque les noms des entrées, une autorisation audio explicite ouvre puis ferme aussitôt un flux de découverte sans lecture ni enregistrement. En cas d'ambiguïté, choisir l'entrée USB manuellement. Désactiver Audio Loopback sur le CLP-825 (DEMO/SONG + PIANO/VOICE, C6) puis confirmer une fois par session pour l'entrée choisie. Le collecteur AudioWorklet produit uniquement des zéros en sortie ; un gain nul constitue une seconde protection. Le MIDI est rejoué en temps réel. Après la capture, toutes les pistes d’entrée sont fermées. Quatre profils de mastering (Naturel, Velours, Horizon, Intime), chaleur, clarté, espace, largeur stéréo, compression et niveau RMS cible sont calculés dans un OfflineAudioContext. Le master est limité à −1,5 dBFS en crête échantillonnée (pas une mesure true peak ou LUFS). L’original est conservé intact. La préécoute A/B utilise uniquement un tampon audio fini en lecture, sans entrée USB ni MIDI ; la préécoute du master déverrouille les exports. Un changement de réglage exige une nouvelle préécoute. Les fichiers restent en mémoire ; télécharger avant de fermer ou modifier l'œuvre. Une capture arrivant à pleine échelle doit être refaite à niveau inférieur. Ne pas activer de monitoring système ni de loopback matériel : l’application n’en contrôle pas les réglages.

Limite actuelle de capture : trois minutes. Le WAV encode les échantillons réellement fournis par le navigateur en PCM 24 bits sans prétendre augmenter la résolution native. Le MP3 est produit par un worker séparé à 320 kb/s, aux fréquences prises en charge. La vidéo portrait est produite séparément avec MediaRecorder et une nouvelle sculpture synchronisée sur le master ; le rendu n'est pas une reproduction visuelle pixel pour pixel du live. La qualité et la disponibilité de WebMIDI, USB Audio, des encodeurs et la latence doivent être validées sur le matériel cible.

## Construction

Node 24. npm install, npm run dev. npm run build effectue les tests, prépare l'encodeur MP3, puis compile Vite. Déploiement GitHub Actions / Pages.

- [Documentation MIDI Yamaha CLP-825 (août 2024)](https://jp.yamaha.com/files/download/other_assets/6/2308726/CLP-825_midi_reference_En_A0.pdf). 
- MP3 : @breezystack/lamejs 1.2.7 (LGPL-3.0), module non modifié servi séparément avec notices et source dans vendor/. Wrapper public/mp3.worker.js LGPL-3.0-only. Vérifier la provenance et les obligations de distribution avant commercialisation.
- Déploiement : https://pierkiroule.github.io/PianoRizon/
- Aucun compte, serveur d'enregistrement ni garantie de fonctionnement hors ligne.

Version 0.15.2 — alpha. Le test USB-MIDI / Audio sur le CLP-825 et les exports sur les différents navigateurs restent nécessaires avant une sortie commerciale.

