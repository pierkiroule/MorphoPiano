# Pianorizon •°
**Quand deux horizons se rencontrent.**

Un compagnon de voyage improvisé pour piano numérique. Deux voix musicales s'entrelacent, sans partition, sans paroles, sans score, sans durée imposée.

## Prototype V0.1
React + Vite + TypeScript + Three.js. Web MIDI natif, intelligence procédurale locale, aucun LLM ni serveur.

- Connexion MIDI entrée/sortie, choix explicite des ports, test sonore et libération des connexions.
- Le piano conserve son son local. Le partenaire joue sur un canal MIDI séparé.
- Analyse en temps réel du registre, des notes récentes, de la pulsation et des motifs.
- Contrechant adaptatif, reprise de motifs, variation, espace et retrait.
- Deux nuées de filaments 3D bichromes, animées indépendamment par les deux flux MIDI.
- Mode démonstration sonore tactile pour tester sans piano.
- Aucune prétention de valider la qualité musicale sur matériel avant essais réels.

## Développement
Node 22+ : `npm install`, `npm test`, `npm run dev`, `npm run build`.

## Publication
GitHub Actions → GitHub Pages. Activer Settings → Pages → Source → GitHub Actions.
