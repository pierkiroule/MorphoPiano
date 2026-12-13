# Pianorizon •°
**Quand deux horizons se rencontrent.**

Une improvisation. Deux présences. Aucun chemin imposé.

## V0.2 — Les O•°
- Cliquer sur « Écouter la rencontre » : un pianiste virtuel improvise, le moteur Interweaver construit une seconde ligne en temps réel.
- Trois comportements du pianiste virtuel : Intime, Ondulant, Vagabond, avec variations de rythme, registres, motifs et accords.
- Régler la présence du partenaire ou activer Solo pour comparer. Nouvelle improvisation = nouvelles graines.
- Quatre O•° : Sillage, Tresse, Ressac, Éclipse, chacun avec sa personnalité, sa palette et ses réglages persistants.
- Membrane 3D : sa taille suit la pédale virtuelle ; deux nuées filamenteuses réagissent à leurs flux MIDI respectifs.
- Carrousel de quatre panneaux (trois commandes visibles), flèches et balayage. Appui long ou Personnaliser pour échanger les emplacements. Tous les interrupteurs restent actifs hors de leur panneau.
- Les commandes musicales agissent en temps réel ; réverbération, patine filtrée et texture harmonique sont spécifiques au partenaire. Cinq palettes bichromes.
- Le laboratoire affiche les notes et le temps de jeu simultané.
- Synthèse Web Audio procédurale légère : le son est une approximation de piano, pas un échantillonnage Yamaha. Aucun fichier audio tiers, aucun serveur, aucune voix.

## Architecture
React + Vite + TypeScript + Three.js. Le pianiste virtuel émet des messages MIDI note-on/note-off. Le moteur analyse le registre, les classes de hauteur, les notes tenues, la densité et les intervalles temporels ; il sélectionne des notes compatibles et alterne tressage, écho, dérive et retrait. Les réponses se superposent au jeu, sans tour imposé.

Le module Web MIDI natif `src/midi.ts` est préparé pour une future connexion au Yamaha Clavinova ; il n'est pas activé dans cette démo. L'interface ne demande donc aucune permission MIDI. La qualité musicale, le rendu WebGL sur téléphone, les timbres matériels et la compatibilité Yamaha restent à valider. La pédale virtuelle est un contrôle continu de présence, pas une mesure de pédale matérielle.

## Développement
Node 24 : `npm install`, `npm test`, `npm run dev`, `npm run build`.

## Publication
GitHub Actions → GitHub Pages. Activer Settings → Pages → Source → GitHub Actions, puis relancer le workflow.
