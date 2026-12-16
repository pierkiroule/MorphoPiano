# pianOrizon•° — Matrice de lutherie du CLP-825

Document de conception pour les auditions. Les recettes ci-dessous ne sont pas encore des presets jouables. Les temps et intensités sont des points de départ. Aucune écoute matérielle ni préférence de public n'est présumée.

## Ce que l'on cherche

Quelle envie de jeu apparaît sous les doigts ? On garde une proposition si le pianiste peut provoquer sa réponse, la retenir et la reconnaître sans regarder le Sunset. Une seule idée musicale au premier plan. Les changements de timbre, de durée et d'espace servent cette idée.

## Matrice de composition

Choisir une ligne directrice dans chaque dimension. Ne pas tout cumuler.

| Dimension | Possibilités à croiser | Critère d'écoute |
|---|---|---|
| Geste déclencheur | effleurement, accent relatif, staccato, note tenue, reprise, relâchement, silence | Peut-on refaire le geste volontairement ? |
| Voix ciblée | mélodie supérieure, basse, note intérieure tenue, note isolée, dernière note d'une phrase | Que devient la main gauche ? |
| Contexte | registre, densité, intervalles simultanés, durée entre attaques, sustain, changement de basse | Le même geste garde-t-il sa lisibilité ? |
| Hauteur | unisson, octave ±12, quinte +7, douzième +19, note réellement jouée dans l'accord, note commune à deux accords | La couleur respecte-t-elle mineur, chromatisme et modulations ? |
| Temps | attaque commune, reflet à 60–110 ms, réponse à 280–520 ms, apparition après 0,7–1,5 s, au lever du doigt | La pulsation reste-t-elle libre ? |
| Forme | ponctuation brève, croissance lente, extinction, rebond unique, deux réponses décroissantes, aucun ajout | Peut-on obtenir un vrai silence ? |
| Piano porteur | CFX, Bösendorfer, Pop Grand, Stage E.Piano, DX E.Piano | Le phrasé demeure-t-il reconnaissable ? |
| Couleur secondaire | vibraphone, clavecin, orgue à tuyaux, orgue jazz, cordes, autre piano, aucune | Quelle partie de la note change, attaque ou fin ? |
| Expression | vélocité relative, seuil progressif, registre, courbe de toucher, dynamique inverse sur la seule voix ajoutée | Peut-on encore jouer pianissimo ? |
| Espace | centre fixe, profondeur du reflet seul, panoramique réduit, alternance lente, chorus sur une seule voix | Le centre du piano reste-t-il stable ? |
| Pédale centrale | dosage, ouverture graduelle de registre, apparition d'une réponse, seuil de durée, passage entre deux matières | À mi-course, a-t-on déjà un instrument intéressant ? |
| Retrait | suspension en jeu dense, annulation au changement harmonique, plafond de voix, extinction au lever de pédale | Le pianiste garde-t-il le dernier mot ? |

## Ce que fait réellement la version 0.15.2

Lecture de src/morph.ts, src/nativeMorph.ts, src/labRecipe.ts et src/usbPiano.ts. Les six bases ont trois voix principales. Le second timbre double les touches à l'unisson. Les échos répètent la hauteur initiale. La quinte de la recette est simultanée. Le bouton Attaque agit sur un paramètre de l'ancien aperçu et ne pilote pas le Yamaha. La pédale modifie surtout les niveaux d'expression. Les canaux 2 à 6 sont déjà distribués entre original, morphose, cordes, échos et fusion.

Référence matérielle : [Yamaha CLP-825 MIDI Reference, p. 3–4](https://jp.yamaha.com/files/download/other_assets/6/2308726/CLP-825_midi_reference_En_A0.pdf). Dix voix, messages de notes et contrôles MIDI. Le logiciel doit décider quelles notes émettre et quand. Le CC11 agit sur tout un canal. Pour faire éclore une note isolée, dédier un canal à cette voix ou limiter l'effet à une seule note à la fois. Ne pas changer de programme sous des notes tenues. Doser le départ de réverbération (CC91) sans présumer du contrôle de la durée de salle. Vérifier la réponse effective de chaque timbre sur le piano.

## Six candidats à auditionner

Le CFX seul correspond au mix nul. Les proportions indiquées sont des repères de jeu, pas des mesures acoustiques. La pédale conserve la logique de maintien, gel et reprise en sens inverse. Les changements de règles s'appliquent aux nouvelles attaques pour ne pas déplacer une note tenue.

| O° | Geste et matière | Vers 30 % | Vers 65 % | Vers 100 % | Retrait |
|---|---|---|---|---|---|
| Velours | Effleurer puis accentuer la même note. Bösendorfer et Stage E.Piano | Bas médium plus rond | Un peu de Stage uniquement sous les notes douces du médium | Les pianissimi deviennent électriques, les accents restent acoustiques et centrés | Aucune hauteur ajoutée. Pas de doublure dans le grave |
| Ressac | Laisser respirer la fin de phrase. CFX puis vibraphone | Dernière note aiguë rendue doucement après 360 ms de silence | Le reflet choisit la quinte si elle est dans l'accord, sinon l'octave | Une seconde réponse à l'octave, plus lointaine et plus réverbérée, à 820 ms | Annuler les réponses à la reprise du jeu. Jamais d'écho par touche d'un accord |
| Prisme | Faire ressortir une note au sommet d'un accord. Pop Grand et DX | Une pointe de DX sur l'accent le plus haut | Reflet bref à l'octave après 75 ms | L'octave s'éclaire et se décale légèrement à droite | Une seule attaque ajoutée par groupe de 45 ms. Pas de reflet hors tessiture |
| Éclipse | Poser une basse et changer les accords au-dessus. Bösendorfer et orgue à tuyaux | Assombrir doucement le grave | Une seule basse tenue prend un fond d'orgue à l'unisson après 500 ms | Substitution par une octave grave si la note résultante reste au-dessus de MIDI 32 | Couper la basse précédente au changement. Interdire toute accumulation sous sustain |
| Floraison | Garder un doigt immobile au milieu d'un arpège. CFX et cordes | Seules les tenues au-delà de 1,4 s fleurissent | Seuil de 900 ms, entrée des cordes en 700 ms | Seuil de 600 ms, une voix de cordes plus présente et plus profonde | Lire les touches physiquement tenues, indépendamment du sustain. Une voix, extinction au lever du doigt |
| Sillage | Détacher une mélodie comme en pizzicato. Stage et clavecin | Le relâchement bref colore la note | Après un staccato de moins de 170 ms, ponctuation sèche à la même hauteur | La ponctuation monte à l'octave dans le médium et reste très courte | Silence sur le legato. Désactiver les ponctuations dans les traits rapides |

## Arbitrages avant le premier essai

- Priorité à Floraison, Ressac et Velours. Leurs gestes sont distincts et testables avec une seule phrase.
- En réserve, Prisme et Sillage se disputent la place de l'instrument percussif. Les comparer en aveugle. Éclipse exige une écoute sur les haut-parleurs du CLP et au casque.
- Écarter d'abord le miroir chromatique systématique, la quinte ajoutée à toutes les touches, les cascades dans le grave et le panoramique du piano principal. Les réintroduire seulement si un geste précis les rend maîtrisables.
- Pour Ressac, vérifier les classes de hauteurs sur les autres notes tenues ou sur le dernier accord stable. Ne jamais valider une quinte avec les notes générées. En cas d'incertitude préférer une octave, un unisson ou le silence.
- Rejouer les gestes depuis le MIDI source avec le même moteur déterministe. Conserver les relâchements physiques, le sustain et la courbe de mix. Annuler les temporisations sur arrêt, coupure ou changement de prise. Garder la capture USB isolée.

## Audition au piano

Enregistrer une seule prise MIDI sèche. Rejouer chaque candidat avec exactement les mêmes nuances et le même mix, puis laisser le pianiste improviser librement. Égaliser le volume perçu, masquer les noms et permuter l'ordre.

1. Un do médium du pianissimo au forte, puis le même do détaché et tenu.
2. Main gauche do–sol, main droite mi–ré–do. Tenir le mi en continuant à jouer, puis refaire avec la pédale forte seule.
3. Do–mi–sol, puis do–mi–sol dièse. Terminer sur do. Ressac peut répondre sol dans le premier cas. Il doit éviter le sol naturel dans le second.
4. Passage de notes isolées à des accords serrés, puis silence. Écouter les résidus après relâchement.
5. Immobiliser le mix à mi-course, inverser le sens au prochain appui, reprendre la phrase. Écouter les ruptures de niveau.

Pour chaque prise noter le geste découvert, la première gêne, le passage le plus beau, le désir de continuer à jouer et la réponse à cette question : « Que jouerais-tu autrement avec cet instrument ? » Une identité qui ne se distingue qu'à l'écran n'entre pas dans la collection.
