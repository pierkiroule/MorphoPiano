# pianOrizon•°

**Libérez le potentiel de votre piano numérique.**

pianOrizon transforme le piano numérique en un espace d'exploration sonore et visuelle. Un seul pianiste, aucune improvisation autonome. Pas de grille rythmique obligatoire ni de studio multipiste.

## Quatre espaces

- **Labo — O•°** : fusion de deux Orizons, variation des traits MIDI, deux timbres natifs distincts si disponibles. Les créations enregistrées peuvent devenir parents à leur tour.
- **Orizons — O•°** : six identités sonores et six horizons Canvas 2D associés. Velours / Velvet, Mercury, Prism, Obsidian, Bloom, Nebula. Jeu libre, comparaison original / morphose, pédale centrale et oscillateur. Le mix commande simultanément l'immersion visuelle du disque vers la ligne Sunset.
- **Traces** : mémoire locale MIDI dès les premières notes. Conserver, réécouter, changer d'Orizon, réenregistrer, découper, dupliquer, déplacer et corriger. Une seule ligne temporelle, sans quantification imposée. L'édition détaillée est repliée.
- **Éditions** : rejouer les traces sur le piano et capturer son audio USB sans retour logiciel. Puis exporter le même master en WAV PCM 24 bits, MP3 et vidéo portrait. MP4 si le navigateur l'encode, WebM sinon. La vidéo est régénérée à partir des événements MIDI et de la sculpture, sans nouvelle relecture matérielle. Aucun encodage en live.

## Jouer

Aperçu tactile : activer le son puis jouer le clavier pentatonique multitouch (AZERTY également). Le timbre logiciel n'est pas le timbre exact du Yamaha.

Mode Yamaha USB expérimental (CLP-825) : désactiver manuellement Local Control sur le piano avant la connexion, sélectionner explicitement les ports MIDI. Le clavier transmet sur le canal 1. Le moteur matériel rejoue les notes sur les canaux 2 (CFX original), 3 (Orizon), 4 (cordes), 5 (échos), 6 (deuxième timbre hybride). La pédale centrale CC66 bascule le mix par pression courte ; un appui long active/désactive l'oscillateur. La pédale forte CC64 transmet le sustain. Réactiver Local Control après déconnexion. Ne pas utiliser d'autres apps sur ces canaux. Aucun audio USB ouvert en jeu natif.

La mémoire s'active dès la première note et reste dans l'application. Conserver ou effacer une prise, ou passer dans Traces après avoir relâché les touches et le sustain pour conserver la prise. La déconnexion termine également la prise. Les traces sont sauvegardées localement. Une œuvre contient au plus 60 clips et 10 minutes ; le fichier .morpho.json conserve les notes, pédales et automatisations, tandis que le MIDI standard transporte les notes et le sustain. Les clés locales historiques et le format de fichier restent compatibles. L'export fichier permet de conserver d'autres œuvres.

## Produire une édition

Connecter le piano et désactiver Audio Loopback (confirmation utilisateur). Dans Éditions, choisir explicitement l'entrée USB du piano. Le collecteur AudioWorklet produit uniquement des zéros en sortie ; un gain nul constitue une seconde protection. Le MIDI est rejoué en temps réel. Le master audio reste en mémoire ; télécharger les fichiers avant de fermer ou modifier l'œuvre.

Limite actuelle de capture : trois minutes. Le WAV encode les échantillons réellement fournis par le navigateur en PCM 24 bits sans prétendre augmenter la résolution native. Le MP3 est produit par un worker séparé à 320 kb/s, aux fréquences prises en charge. La vidéo portrait est produite séparément avec MediaRecorder et une nouvelle sculpture synchronisée sur le master ; le rendu n'est pas une reproduction visuelle pixel pour pixel du live. La qualité et la disponibilité de WebMIDI, USB Audio, des encodeurs et la latence doivent être validées sur le matériel cible.

## Banque audio de démonstration

Salamander Grand Piano V3 — Alexander Holm, Yamaha C5 enregistré. [CC BY 3.0 Unported](https://creativecommons.org/licenses/by/3.0/). [Collection originale](https://archive.org/details/SalamanderGrandPianoV3). [Distribution MP3 Tone.js](https://github.com/Tonejs/audio/tree/master/salamander). Une couche de vélocité ; 20 hauteurs, transpositions intermédiaires. Synthèse de secours si indisponible. Les profils ne sont pas les presets Yamaha. Les anciennes briques de patine restent dans le dépôt, mais ne font pas partie du jeu Pure MIDI.

## Construction

Node 24. npm install, npm run dev. npm run build effectue les tests, prépare les échantillons et l'encodeur MP3, puis compile Vite. Déploiement GitHub Actions / Pages.

- [Documentation MIDI Yamaha CLP-825 (août 2024)](https://jp.yamaha.com/files/download/other_assets/6/2308726/CLP-825_midi_reference_En_A0.pdf). 
- MP3 : @breezystack/lamejs 1.2.7 (LGPL-3.0), module non modifié servi séparément avec notices et source dans vendor/. Wrapper public/mp3.worker.js LGPL-3.0-only. Vérifier la provenance et les obligations de distribution avant commercialisation.
- Déploiement : https://pierkiroule.github.io/PianoRizon/
- Aucun compte, serveur d'enregistrement ni garantie de fonctionnement hors ligne.

Version 0.12.0 — alpha. Le test USB-MIDI / Audio sur le CLP-825 et les exports sur les différents navigateurs restent nécessaires avant une sortie commerciale.
