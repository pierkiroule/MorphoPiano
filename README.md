# Pianorizon •°
**Quand deux horizons se rencontrent.**

Une improvisation. Deux présences. Aucun chemin imposé.

## V0.1 — Laboratoire autonome
- Cliquer sur « Écouter la rencontre » : un pianiste virtuel improvise, le moteur Interweaver construit une seconde ligne en temps réel.
- Trois comportements du pianiste virtuel : Intime, Ondulant, Vagabond, avec variations de rythme, registres, motifs et accords.
- Régler la présence du partenaire ou activer Solo pour comparer. Nouvelle improvisation = nouvelles graines.
- Deux nuées de particules et de filaments Three.js, cinq palettes bichromes.
- Le laboratoire affiche les notes et le temps de jeu simultané.
- Synthèse Web Audio procédurale légère : le son est une approximation de piano, pas un échantillonnage Yamaha. Aucun fichier audio tiers, aucun serveur, aucune voix.

## Architecture
React + Vite + TypeScript + Three.js. Le pianiste virtuel émet des messages MIDI note-on/note-off. Le moteur analyse le registre, les classes de hauteur, les notes tenues, la densité et les intervalles temporels ; il sélectionne des notes compatibles et alterne tressage, écho, dérive et retrait. Les réponses se superposent au jeu, sans tour imposé.

Le module Web MIDI natif `src/midi.ts` est préparé pour une future connexion au Yamaha Clavinova ; il n'est pas activé dans cette démo. L'interface ne demande donc aucune permission MIDI. La qualité musicale, les timbres matériels et la compatibilité Yamaha restent à valider.

## Développement
Node 24 : `npm install`, `npm test`, `npm run dev`, `npm run build`.

## Publication
GitHub Actions → GitHub Pages. Activer Settings → Pages → Source → GitHub Actions, puis relancer le workflow.
