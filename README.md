# Pianorizon •°
**Quand deux horizons se rencontrent.**

Une improvisation. Deux présences. Aucun chemin imposé.

## V0.5 — Les O•° du Yamaha CLP-825
- Cliquer sur « Écouter la rencontre » : un pianiste virtuel improvise, le moteur Interweaver construit une seconde ligne en temps réel.
- Trois comportements du pianiste virtuel : Intime, Ondulant, Vagabond, avec variations de rythme, registres, motifs et accords.
- Régler la présence du partenaire ou activer Solo pour comparer. Nouvelle improvisation = nouvelles graines.
- Quatre O•° : Sillage, Tresse, Ressac, Éclipse, chacun avec sa personnalité, sa palette et ses réglages persistants.
- Tunnel 3D de membranes successives : perspective en profondeur, avance continue et ouverture pilotée par la pédale virtuelle.
- Deux nuées filamenteuses calculées par shaders GPU, chacune animée par son flux MIDI : densité, forme des grains, opacité, vitesse et mémoire d'énergie évoluent sans changement de teinte. Les deux trajectoires se rapprochent localement lorsqu'elles jouent ensemble. Les palettes restent celles choisies par le pianiste.
- Mode de mouvement réduit respecté ; le déplacement de caméra et le défilement s'arrêtent, mais la réactivité musicale reste présente.
- Carrousel de quatre panneaux (trois commandes visibles), flèches et balayage. Appui long ou Personnaliser pour échanger les emplacements. Tous les interrupteurs restent actifs hors de leur panneau.
- Les commandes musicales agissent en temps réel ; réverbération, patine filtrée et texture harmonique sont spécifiques au partenaire. Cinq palettes bichromes.
- Le laboratoire affiche les notes et le temps de jeu simultané.
- Piano procédural à deux couches de vélocité : cordes légèrement désaccordées, harmoniques amorties, attaque de marteau, résonance et décroissance selon le registre. Échantillons générés localement et mis en cache, panoramique par note, réverbération stéréo. Ce n'est pas un enregistrement de piano acoustique ou du Yamaha.
- Phrasés du pianiste virtuel enrichis (rubato, motifs et accents variables, respirations). Le partenaire relâche les notes trop proches ou dissonantes lors d'une nouvelle note du pianiste.
- Les événements note-on produisent des impulsions spatiales indépendantes sur chaque horizon. Deux rubans particulaires ouverts traversent horizontalement la scène, sans spirale. Seules les membranes concentriques avancent dans la profondeur, avec une ouverture pilotée par la pédale. Aucun changement de teinte automatique.

## Architecture
React + Vite + TypeScript + Three.js. Le pianiste virtuel émet des messages MIDI note-on/note-off. Le moteur analyse le registre, les classes de hauteur, les notes tenues, la densité et les intervalles temporels ; il sélectionne des notes compatibles et alterne tressage, écho, dérive et retrait. Les réponses se superposent au jeu, sans tour imposé.

Le module Web MIDI natif `src/midi.ts` est préparé pour une future connexion au Yamaha Clavinova ; il n'est pas activé dans cette démo. L'interface ne demande donc aucune permission MIDI. La qualité musicale, le rendu WebGL sur téléphone, les timbres matériels et la compatibilité Yamaha restent à valider. La pédale virtuelle est un contrôle continu de présence, pas une mesure de pédale matérielle.

## Développement
Node 24 : `npm install`, `npm test`, `npm run dev`, `npm run build`.

## Publication
GitHub Actions → GitHub Pages. Activer Settings → Pages → Source → GitHub Actions, puis relancer le workflow.

## Profil matériel CLP-825
Source : [Yamaha CLP-825 MIDI Reference, août 2024, pp. 3-4](https://jp.yamaha.com/files/download/other_assets/6/2308726/CLP-825_midi_reference_En_A0.pdf).
Les 10 sonorités natives sont référencées dans src/yamaha.ts. Les cinq pianos sont utilisés par les O•° : Sillage (Bösendorfer), Tresse (CFX), Ressac (Stage E.Piano), Éclipse (DX E.Piano), Élan (Pop Grand). Les noms, valeurs par défaut et personnalités sont des choix créatifs de Pianorizon, non des presets Yamaha.
Contrôles de l'alter ego : CC7 volume, CC10 panoramique, CC11 expression, CC91 réverbération, CC93 chorus, CC74 brillance. Les trois derniers sont activés via les interrupteurs du carrousel. Tous les réglages sont mémorisés par O•°. L'effet exact dépend de la voix matérielle et reste à vérifier sur le piano.
Le module PianoMidi prépare la banque et le programme natifs et les CC sur le canal 2, sans changer la voix du clavier local. La connexion matérielle n'est toujours pas activée dans la démo autonome. Les cinq timbres Web Audio sont des approximations procédurales, et non les échantillons Yamaha. Aucune permission MIDI n'est demandée.

## V0.6 — Explorer
Deux modes utilisables sans piano connecté :
- Explorer (par défaut) : activer le son puis jouer dix touches pentatoniques sur deux octaves. Accords multitouch, glissando, maintien, vélocité selon la position verticale et la pression disponible. Au clavier AZERTY : A Z E R T Y U I O P. Le partenaire écoute avant de répondre ; ses notes restent dans la gamme et évitent les collisions avec les notes tenues.
- Écouter : improvisation autonome précédente, trois styles.
La pédale virtuelle et le bouton Solo permettent de comparer jeu seul et jeu à deux, avec les cinq O•° et leurs réglages. La connexion matérielle Rencontrer reste à intégrer et tester ; aucune permission MIDI ni entrée micro n'est demandée dans cette version.
