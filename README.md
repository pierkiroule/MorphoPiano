# MorphoPiano•° — Atelier sonore (V0.10)

Un nouvel horizon pour chaque improvisation. Un seul pianiste, aucune improvisation autonome.

## Utilisation
- Explorer : activer le son puis jouer le clavier tactile pentatonique (multitouch et clavier AZERTY). Choisir un style et comparer le piano original à sa morphose avec le curseur ou l'oscillateur.
- Yamaha USB : mode expérimental. CLP-825 en USB-MIDI, désactiver manuellement Local Control sur le piano avant de connecter. Choisir les ports d'entrée et de sortie du CLP-825. Le moteur matériel rejoue les notes sur les canaux 2 (original CFX), 3 (morphose), 4 (cordes), 5 (échos). Le clavier doit transmettre sur le canal 1. La pédale centrale CC66 bascule le mix. La pédale forte CC64 transmet le sustain. Réactiver Local Control après déconnexion. Ne pas utiliser d'autres apps sur ces canaux. Aucun audio Web Audio n'est ajouté au Yamaha dans ce mode.
- Six profils : Feutré, Cinématique, Onirique, Noir, Vintage, Éthéré. Réglages mémorisés par style.
- Les effets dépendent des possibilités du moteur Yamaha. Attaque, relâchement et EQ de l'aperçu audio ne sont pas envoyés au matériel. Le mix natif et la compatibilité des commandes restent à tester sur le CLP-825.

## Banque audio
Salamander Grand Piano V3 — Alexander Holm, Yamaha C5 enregistré. [CC BY 3.0 Unported](https://creativecommons.org/licenses/by/3.0/). [Collection originale](https://archive.org/details/SalamanderGrandPianoV3). [Distribution MP3 Tone.js](https://github.com/Tonejs/audio/tree/master/salamander). MorphoPiano sélectionne 20 hauteurs, transpose entre échantillons, façonne les enveloppes et applique des effets temps réel. Une seule couche de vélocité dans cette distribution. Vintage utilise une synthèse locale de piano électrique, Éthéré ajoute une nappe synthétique. Il ne s'agit pas d'échantillons CFX ou Bösendorfer du CLP-825.
La compilation tente de télécharger les MP3 dans public/samples pour les servir depuis GitHub Pages. Si nécessaire, l'aperçu tente la source distante, puis une synthèse locale de secours. L'interface indique si la banque est disponible.

## Construction
Node 24 : npm install, npm run samples, npm run dev. npm run build effectue les tests, télécharge les échantillons puis compile Vite. Déploiement GitHub Actions / Pages.

## Documentation matériel
[Yamaha CLP-825 MIDI Reference, août 2024](https://jp.yamaha.com/files/download/other_assets/6/2308726/CLP-825_midi_reference_En_A0.pdf). Codes de banques et de programmes dans src/yamaha.ts. Les presets sont des choix créatifs MorphoPiano, non des presets Yamaha.

## Patine•°
Sélectionner Pluie, Vinyle, Océan, Feu, Aube ou une URL HTTPS directe vers un fichier audio (CORS, taille limitée à 12 Mo). Les textures sont recoupées à 60 s au maximum après décodage, fondues à la jonction et normalisées. Vinyle est une synthèse locale originale, les quatre autres sources sont distribuées avec leurs crédits par [moonseal](https://github.com/twtrubiks/moonseal/blob/main/public/audio/README.md) (voir public/textures/ATTRIBUTION.txt produit lors du build). Mode réactif : une note ouvre progressivement l'enveloppe, puis la texture se résorbe. Mode continu : boucle discrète. Dans les deux cas, son intensité suit le mix Original/Morphose ; les paramètres sont mémorisés par O•°. En Explorer, la texture traverse le master et son limiteur. En Yamaha USB, une sortie audio logicielle distincte est utilisée, éventuellement le CLP-825 en USB Audio selon le routage système. MIDI seul ne transporte pas la texture. Les liens personnels sont chargés directement par le navigateur, sans proxy ; fournir uniquement des fichiers que l'on a le droit d'utiliser.
## Collection I — Atelier
Six matières sculpturales GPU (Velvet, Mercury, Prism, Obsidian, Bloom, Nebula) remplacent définitivement les deux voilures dans l'application. La géométrie, les matières, la lumière et les particules évoluent selon le mix, les notes, la vélocité, les accords, les graves/aigus et le sustain. En mode Explorer le niveau audio de sortie module le rendu ; en mode Yamaha le MIDI pilote la sculpture sans capture audio obligatoire. L'option Écoute USB analyse une entrée choisie explicitement, dans un circuit à gain zéro, sans enregistrement ni réinjection. La compatibilité de l'entrée USB dépend du navigateur et du matériel.
- Immersion : agrandit la scène, masque les réglages secondaires ; Échap pour revenir.
- Capturer : génère une carte de la sculpture PNG (1080 × 1350).
- Collection privée : conserver jusqu'à 40 études de timbre et mix, localement. Un lien de partage transporte uniquement les paramètres musicaux validés, jamais une URL personnelle de patine, ni une identité de périphérique, ni un enregistrement. Lien de partage et export ne nécessitent aucun compte.
- Pédale centrale CC66 : pression courte bascule Original/Morphose ; appui long (650 ms) active/désactive l'oscillateur. La pédale forte reste le sustain. À vérifier sur le CLP-825.
- Palette graphite, ivoire et matériaux par édition ; chaque nom de matière est associé à un preset sonore existant.
- Le manifeste et l'icône sont fournis, mais il n'y a pas de garantie de fonctionnement hors ligne.
- Nouvelle URL : https://pierkiroule.github.io/MorphoPiano/
