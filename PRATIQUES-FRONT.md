# PRATIQUES-FRONT.md — pratiques de développement front des apps Gradilis

Compagnon de [`DESIGN.md`](./DESIGN.md) : `DESIGN.md` dit **à quoi** doit ressembler un écran
(charte, tokens, états, accessibilité) ; ce fichier dit **comment** l'écrire et le tester sans
retomber dans des pièges déjà rencontrés. Il s'adresse aux humains comme aux agents IA, et les
`CLAUDE.md` des apps Gradilis y renvoient. Chaque règle tient en quelques lignes ; elle existe
parce que son contraire a produit un défaut réel.

Les pratiques transverses (backend, migrations, git, déploiement, méthode de travail) ne sont
pas ici : elles vivent dans la documentation interne de l'écosystème.

---

## 1. Consommer le socle

- Installer `@gradilis/ui` en git-dep **épinglée sur un tag** (README § « Consommation ») et
  fabriquer le thème de l'app avec `createGradilisTheme(tokens)` — jamais recopier le thème.
- **Les `peerDependencies` fixent les majeures de l'app** (Node, Mantine, `react-router`,
  zod). Après un bump du tag, lire `npm ls --all` : un `npm install` qui réussit ne prouve pas
  que l'arbre est cohérent, et une borne de peer trop étroite fige Mantine sans rien dire.
- **Côté socle** : borner chaque peer à la MAJEURE (`>=x.y.0 <X+1`), jamais `~x.y.0` — un peer
  étroit fige la version installée dans l'app même si sa propre plage est plus large, et chaque
  correctif de la lib devient alors un tag du socle.
- ⚠️⚠️ **Monter Mantine : le lock peut garder DEUX Mantine, et la montée peut retirer un style que
  personne ne teste** (magasin, 9.7.4 → 9.8.3, 2026-11-28). (1) `npm install` comme `npm update`
  laissaient `@mantine/core` et `hooks` à l'ANCIENNE version à la racine (plage encore satisfaite pour
  `mantine-datatable`) et nichaient la nouvelle sous le workspace : deux `MantineProvider`, donc un
  thème qui n'atteint plus les composants du socle. Remède mesuré : retirer du lock toutes les entrées
  `/@mantine/`, puis `npm install --package-lock-only`, et lire `npm ls @mantine/core --all` (une seule
  version, aucune ligne nichée) AVANT d'installer. (2) Lire le DIFF des feuilles CSS de la lib entre les
  deux versions (`diff` sur `node_modules/@mantine/core/styles/*.css`), pas seulement les notes de
  version : « Fix `theme.cursorType` not affecting some components » voulait dire « vos boutons perdent
  la main » (`cursorType` est posé par le socle depuis la v0.9.8). `tsc` et jsdom ne voient aucun CSS :
  ce genre de régression ne se constate qu'au navigateur ou dans le diff des feuilles. (3) Une note
  « nouveauté x.y.0 » ne dit pas ce qui change CHEZ VOUS : plusieurs « nouveautés 9.8.0 » étaient déjà
  dans le 9.7.4 installé — comparer les fichiers `esm/` des deux arbres avant d'écrire un plan.
- Vérifier `node -v` **avant** tout `npm install` : un npm plus ancien que celui du lockfile peut
  le réécrire (perte de champs, dépendances natives mal résolues).
- Importer le routeur depuis **`react-router`**, jamais `react-router-dom`.
- Une primitive du socle qui ne convient pas **se configure** (`configureNum`,
  `configureNotify`, `GradilisLabelsProvider`, props d'injection) ou **s'améliore dans le
  socle**. Une copie locale « le temps de » diverge : si une app garde exceptionnellement une
  copie, toute évolution générique de cette copie doit être reportée dans le socle.
- **L'app CHARGE la police, le socle ne fait que la NOMMER** (`@fontsource-variable/source-sans-3`
  importé dans le `main.tsx` de l'app depuis la v0.9.7). ⚠️⚠️ Le premier nom de la pile doit être
  celui que déclare la `@font-face` chargée (`"Source Sans 3 Variable"`, pas `"Source Sans 3"`) :
  jusqu'à la v0.9.6 la pile commençait par `Inter` alors que `@fontsource-variable/inter` déclare
  `'Inter Variable'`, et le magasin s'affichait dans la police du SYSTÈME sans aucun signal. Vérifier
  au navigateur, pas au code : `document.fonts.check('16px "Source Sans 3 Variable"')` et la police
  calculée d'un texte.
- **`index.html` et Vite : `vite-ignore` sur tout `<link href>` construit à la main** (route d'API,
  adresse calculée). Vite traite ces `href` comme des assets et, EN DEV, leur ajoute la base une
  seconde fois (`/proxy/6002/proxy/6002/…`), même après `%BASE_URL%` ; `vite-ignore` est retiré du
  HTML et laisse l'adresse telle quelle, en dev comme au build. Le vérifier sur le HTML TRANSFORMÉ
  par Vite (`createServer` puis `transformIndexHtml`), jamais sur le seul `dist/` : le build ne
  montre pas le défaut (magasin, lot F du chantier push, 2026-11-28).

## 2. Écrans et composants

- **Toute requête a trois états, pas deux** : chargement, échec, données. `disabled={!data}`
  confond l'échec avec le chargement et laisse un bouton grisé sans explication. Chaque écran
  rend en plus les états vide et partiel (`DESIGN.md` §5).
- **Un état vide ne se rend qu'après une lecture RÉUSSIE, et « pas d'erreur » n'est pas « réussi »** :
  une liste qui vaut `[]` par défaut et un écran qui ne lit que `data` et `isLoading` affichent
  « Aucun … » sur une panne. Et hors connexion, TanStack Query (`networkMode: 'online'`, son défaut)
  met la requête en PAUSE : ni `isLoading`, ni `isError`. Le prédicat à tester est « rien en main »
  = `isLoadingError || (isPending && isPaused)` ; une RELECTURE en échec garde `data`, on n'efface
  pas ce qui a été lu. Une panne se rejoue donc deux fois : serveur en erreur, puis réseau coupé
  (`onlineManager.setOnline(false)` en test). Payé dans magasin sur 48 pages (critique UI/UX de
  novembre 2026 ; patron `lib/queryRead.ts`, garde de source `emptyStateSaysFailure.guard.test.ts`).
- **Un écran écrit la période que le serveur a SERVIE, pas celle de son champ** : quand une route
  rogne la période demandée (horizon de lecture d'un rôle, plafond d'historique) et rend la période
  couverte, l'afficher telle quelle et dire l'écart (« Votre accès ne lit pas avant le … »). Écrire la
  période demandée au-dessus de chiffres partiels annonce « un mois » sur une semaine. ⚠️ Ne
  comparer que la période servie et la demande QUI L'A PRODUITE : pendant une relecture, l'état
  porte encore la réponse précédente, et la mention s'afficherait à tort à qui élargit sa période.
  Payé dans magasin sur trois écrans (critique UI/UX de novembre 2026, `ServedPeriodNote`).
- **Rien d'interactif dans la zone vide d'un tableau `mantine-datatable`, et l'état d'erreur se rend
  À LA PLACE du tableau** (`échec ? <ErrorState/> : <FittedDataTable/>`). Cette zone porte
  `pointer-events: none`, qui s'HÉRITE, et `overflow: hidden` : un bouton passé dans `emptyState`
  s'affiche, prend le focus au clavier, et ne reçoit aucun clic ; un bloc plus haut que le tableau
  vide y est rogné. Dans magasin, « Réinitialiser les filtres » était mort depuis sa création. Si un
  état vide doit porter une action : `.mantine-datatable-empty-state[data-active] > * {
  pointer-events: auto }` — `[data-active]` obligatoire, la bibliothèque rend ce contenu en
  permanence, à opacité nulle quand le tableau a des lignes. ⚠️ Invisible aux tests unitaires
  (happy-dom n'applique pas la feuille de style) : un clic dans un vrai navigateur, ou rien.
- **Mantine ne rejette pas une couleur inconnue du thème** : `color="nomAbsent"` devient une
  valeur CSS invalide, ignorée sans erreur ni warning. N'utiliser que les rampes enregistrées
  par le thème (sémantiques du socle ou rampes de marque de l'app). ⚠️ La règle écrite ne suffit pas :
  présente ici depuis le 2026-09-24, elle n'a pas empêché magasin d'afficher en GRIS ses alertes « à
  surveiller » (températures, DLC, échéances, retours fournisseur) à cause de deux noms fantômes, vus par
  hasard sur une capture le 2026-12-29. Poser un garde-fou de source qui compare chaque nom de rampe employé
  à `theme.colors`, et le voir rougir une fois : modèle `frontend/src/theme/couleursConnues.guard.test.ts`
  dans magasin.
- **Un état qui change très souvent (progression, minuterie) ne vit pas dans l'état de la
  page** : chaque tick re-rend tout l'arbre. Le confiner au plus petit composant qui l'affiche.
- **Recherche au clavier** : un champ contrôlé qui déclenche une requête à chaque frappe perd
  des frappes. Débouncer (≈ 250 ms) avec une valeur locale découplée de la requête.
- **Plages de dates Mantine** (`type="range"`) : gérer explicitement l'état intermédiaire
  `[début, null]` dans un brouillon local, sinon certaines options (`allowSingleDateInRange`)
  deviennent inertes.
- **Préférence d'appareil (`localStorage`)** : valeur stockée si présente, sinon défaut
  DÉRIVÉ ; ne rien écrire au montage, sinon le défaut du jour se fige comme un choix de
  l'utilisateur. Toujours lire et écrire dans un `try/catch`.
- **Changer une route ne migre ni les favoris ni les liens enregistrés** : garder les anciens
  chemins dans une table de correspondance testée.
- **Modales** : `data-autofocus` sur le premier champ ; `openConfirm` met le focus sur
  « Annuler » ; neutraliser la soumission répétée par une touche Entrée maintenue.
- **Montants** : dire le régime (HT ou TTC) de tout montant affiché ; il se lit au
  sérialiseur, jamais au nom du champ.
- **Alignement dans les tableaux** : un nombre (quantité, montant, %, compte) s'aligne à
  DROITE, en-tête compris, pour que les unités se lisent en colonne ; une colonne de gestes
  (boutons, menu de ligne) aussi. Le centre ne sert qu'aux pastilles catégorielles courtes
  (statut, calibre). ⚠️ `textAlign`/`ta` ne déplace pas un contenu flex (`Group`, `Stack`) :
  aligner aussi son `justify`/`align`, sinon la cellule ne bouge pas à l'écran.
- **Un composant rendu dans un parent flex rend UN seul nœud, jamais un fragment** : chaque
  nœud d'un fragment devient un item flex. `<Num regime>` rendait montant et « HT » en
  fragment ⇒ dans `Group justify="space-between"` le montant tombait au MILIEU et « HT »
  seul au bord droit (corrigé en v0.9.3 : un `span` enveloppe les deux).
- **Ouvrir un PDF dans un onglet quand l'auth passe par un en-tête** (pas de cookie) : un
  lien direct prendrait un 401, donc le PDF se récupère en blob ; mais `window.open` APRÈS
  l'`await` de génération est bloqué comme pop-up (l'activation du clic ne dure qu'environ
  1 s sous Firefox). Ouvrir l'onglet vide AU CLIC, de façon synchrone, avant tout `await`,
  puis y poser l'URL du blob (révocation différée, jamais immédiate). Repli téléchargement si
  l'onglet est bloqué ou sur iOS ; fermer l'onglet si la génération échoue. ⚠️ Un seul `await`
  placé avant l'appel dans le gestionnaire de clic perd le geste, et le repli téléchargement
  masque le défaut en silence.
- **Une règle métier que le serveur connaît ne se recalcule pas dans le front** (héritage,
  taxes, cascades) : le serveur la résout et la sert, le front l'affiche.
- **Une barre à débordement (« Plus (n) ») mesure des onglets FANTÔMES : sa rangée de mesure
  doit recevoir tout ce qui change la LARGEUR** — une classe qui pose `font-weight: 500` sur
  les vrais onglets et pas sur la rangée invisible fait sous-évaluer TOUTES les largeurs, donc
  garder un élément de trop en barre, donc déborder : exactement ce que le composant existe
  pour empêcher. ⚠️ Faire voyager la classe par une prop DÉDIÉE, jamais par le sac d'attributs
  qui porte les ancres (`data-*`) : un `data-tour` dupliqué sur un élément invisible de 0 px
  donne au moteur de visites une cible fantôme — on échangerait un défaut de mesure contre un
  défaut de visite. ⚠️ Et la signature qui déclenche la remesure doit inclure cette classe,
  sinon un changement de style n'est jamais remesuré.
- **Une classe passée en prop et posée sur un composant Mantine entre en CONCURRENCE de
  cascade** : sa racine déclare souvent déjà `position` et `background` à spécificité ÉGALE
  (0,1,0), et `@mantine/core/styles.css` étant importé sans `@layer`, le gagnant ne dépend que
  de l'ORDRE des feuilles. Pour un `sticky` ou un fond opaque, envelopper dans un conteneur NU
  (`<Box className=…>`) plutôt que d'arbitrer cet ordre : les deux issues d'une concurrence
  sont fausses (pas de collage, ou un remplissage de bouton effacé donc une affordance perdue).
  ⚠️⚠️ Et un `sticky` de page se cale **sous l'en-tête fixe**, jamais à `top: 0` : un en-tête `fixed`
  de 56 px à `z-index` élevé range la barre dessous, où elle n'affiche rien — le collage « marche »
  (la position est bien `sticky`) et personne ne le voit. Mesurer avec `elementFromPoint`, pas à l'œil.
  ⚠️ De même, une barre d'onglets tactile porte sa cible de 44 px elle-même : les feuilles de
  hausse tactile couvrent boutons et champs, rarement les onglets.
  ⚠️ Corollaire : un `sticky` ne sort JAMAIS de son parent — posé sur une liste dont le parent
  fait exactement la même hauteur, il n'a aucune course et ne colle pas.
- **⚠️⚠️ Au téléphone, menus et listes déroulantes en `floatingStrategy: 'fixed'`, pour TOUTE l'app** (payé
  dans magasin : livraison #202/#203, puis menu « Plus » de l'en-tête sur le S25 en prod le 2026-11-30). En
  `absolute` (défaut Mantine), un flottant vit dans le document ; s'il déborde un instant à droite, Chrome
  Android élargit le viewport de MISE EN PAGE, tout conteneur `fixed` (en-tête, tiroir, modale plein écran)
  s'étire, son déclencheur part hors écran et le flottant, qui le suit, ENTRETIENT le débordement : menu
  coupé, icônes d'en-tête disparues, menu qui se referme seul. Mesuré à 384 px, toucher, processeur ×6 :
  9 essais sur 10 en `absolute`, 0 en `fixed` ; recensement : tiroir 555 px, formulaire plein écran 544 px.
  Remède : `MantineThemeProvider` avec `components.Popover.defaultProps.floatingStrategy = 'fixed'` sous le
  seuil compact, monté UNE fois sous `MantineProvider` (`Popover` porte `Menu`, `Combobox`/`Select`,
  `HoverCard`), valeur de la requête média lue DÈS le premier rendu (sinon le thème bascule au démarrage
  et re-rend tout l'arbre). Une liste ouverte dans le contenu suit son champ au défilement (mesuré).
  ⚠️ Rogner `html, body { overflow-x: clip }` ne l'empêche PAS (mesuré) ; un `overflow-x: clip` sur le
  conteneur principal ne couvre pas les portails, qui vivent dans `body`. Cause de « l'instant » non
  prouvée (hypothèse : première position calculée avant la largeur du flottant). Référence :
  magasin `frontend/src/lib/phoneFloatingTheme.ts`.
- **Taille de page « Auto » (`FittedDataTable` / `useAutoPageSize`) : une colonne de texte libre qui
  s'enroule rend la hauteur de ligne DÉPENDANTE du nombre de lignes** (payé sur `/deliveries` de
  magasin, 2026-11-07 : « Maximum update depth exceeded »). En `table-layout: auto`, d'autres lignes
  élargissent une colonne, un nom passe à la ligne, la 1ʳᵉ rangée grandit (43 → 57 px) et la taille
  calculée oscillait 13 ↔ 10 sans point fixe. Le socle s'en protège depuis v0.9.6 (repli lu par ref,
  et une taille déjà vue qui revient en montant sous la même clé n'est plus appliquée), mais la table reste plus
  lisible avec `noWrap` sur les colonnes de texte libre (fournisseur, n° de document) : la hauteur
  de ligne redevient une constante.
- **L'en-tête collant de `mantine-datatable` n'agit que si SA boîte défile** (payé sur le retour
  #207 de magasin, 2026-10-26). La lib pose déjà `position: sticky; top: 0` sur son `thead`, mais il
  s'accroche au viewport de son `ScrollArea` interne : sans hauteur, c'est le DOCUMENT qui défile et
  les libellés de colonnes disparaissent. ⚠️⚠️ **`<DataTable maxHeight>` ROGNE au lieu de faire
  défiler** : la lib ne borne que sa racine, et le viewport (`height: 100%` d'un parent flex sans
  hauteur DÉFINIE) retombe en `auto` — mesuré : 1211 px de contenu coupés à 629, lignes du bas
  inatteignables, en-tête toujours pas collé. La borne va sur le VIEWPORT,
  `scrollAreaProps={{ viewportProps: { style: { maxHeight } } }}` (le type de la lib retire `styles`
  de `scrollAreaProps`), diminuée du chrome de la table RACINE (bordures + pagination, lus en
  `:scope >` : une recherche descendante attrape la pagination d'une table ENFANT). `maxHeight` et
  jamais `height` : une liste courte reste courte. ⚠️ La re-mesure observe TOUS les ancêtres jusqu'au
  conteneur principal, pas le seul parent : un filtre qui s'enroule trois niveaux plus haut déplace
  la table sans changer la taille de son parent. ⚠️ Sous un plancher de place, AUCUNE borne (état
  d'avant) plutôt qu'une borne forcée : deux défileurs imbriqués sont pires que le défaut corrigé.
  ⚠️ jsdom n'a aucun layout : aucun banc ne voit ni le rognage ni le collage — la preuve est une
  recette navigateur qui mesure `scrollTop` du viewport et le `top` du `thead`.
- **Une étape de visite guidée qui vise un élément d'une barre à débordement porte un repli**
  (popover centré) : l'élément part dans le menu « Plus » au BUREAU dès que la largeur manque,
  pas seulement sur mobile — et un garde-fou qui vérifie que l'ancre EXISTE dans les sources
  reste vert pendant que l'étape se saute en silence. ⚠️ Ne pas « réparer » en étalant l'ancre
  sur l'entrée de menu : elle n'existe dans le DOM que menu OUVERT.
- **Un texte de visite guidée qui COMPTE ou ÉNUMÈRE des sections ment dès qu'une section est
  gatée** (rôle, module) : dire ce que fait le contrôle, pas combien il contient. Le risque est
  maximal sur une visite SANS liste de rôles, donc jouable par le profil le plus restreint.
- **Le hook « écran compact » vaut `false` au PREMIER rendu** (Mantine `useMediaQuery`,
  `getInitialValueInEffect`) : tout ce qui est calculé UNE FOIS depuis lui (initialiseur de `useState`,
  `data-autofocus` d'une modale) prend la valeur BUREAU sur un vrai téléphone. Lire `matchMedia` en
  synchrone à ces endroits ; un test qui moque le hook à `true` dès le départ ne le voit pas
  (magasin, audit mobile S25, 2026-10-27).
- **Bouton Mantine rogné net au téléphone** : le root est `overflow: hidden`, donc son `min-width: auto`
  tombe à 0 dans un flex, et le libellé est `nowrap; text-overflow: clip` — « C'est fait » devient « C'es ».
  En tactile : `min-width: min-content` + libellé `white-space: normal` (coupure entre les mots). ⚠️ Jamais
  `flex-shrink: 0` global : toute rangée de boutons devient incompressible et déborde (mesuré +85 / +173 px).
- **`TreeSelect` multiple (Mantine 9.7) : Retour arrière sur une recherche VIDE retire la DERNIÈRE valeur**
  (parfois un parent entier sous `checkedStrategy="parent"`), et son gestionnaire clavier appelle votre
  `onKeyDown` puis agit SANS regarder `defaultPrevented` : un `preventDefault` ne protège rien. Invisible dès que
  les pastilles sont masquées (`maxDisplayedValues={0}` + résumé). Contournement : lever un drapeau dans
  `onKeyDown` (Backspace + recherche vide), le retomber en `queueMicrotask`, et ignorer l'`onChange` qui part
  pendant ce temps. Même vigilance sur les autres `Combobox` multi (`MultiSelect`, `TagsInput`) avant de
  masquer leurs pastilles (magasin, retour #220, 2026-11-17).
- **Un champ multiple à pastilles enroule et coûte des lignes de tableau** : `maxDisplayedValues` borne le
  NOMBRE de pastilles, pas leur largeur. Au-dessus d'un tableau auto-ajusté, préférer un résumé texte sur UNE
  ligne (`text-overflow: ellipsis`, « +N » dans un élément à part pour ne jamais être coupé) et la liste
  complète en infobulle — mesuré au navigateur : 30 px contre 54 px et une ligne de données perdue à 1366×768.
- **Une saisie incomplète se dit sur le CHAMP, jamais dans un toast titré « Erreur »** : un formulaire à
  lignes refusé par « Chaque ligne : produit et quantité > 0 », en haut de l'écran, ne dit ni quelle ligne
  ni quoi faire, et au téléphone le toast s'est fermé avant qu'on ait trouvé la ligne. Règle : une ligne
  ENTIÈREMENT vide est ignorée (un « Ajouter » de trop) ; une ligne commencée et incomplète met ses champs
  manquants en rouge avec leur message, l'écran défile jusqu'à la première et y pose le curseur, et UN avis
  ORANGE (il manque une saisie, rien n'a échoué) la nomme (« Ligne 4 : indiquez une quantité »). Un champ
  de quantité s'ouvre VIDE, jamais à 0 si 0 est refusé (magasin, critique UI/UX C9, 2026-11-29).
- **Un écran ne propose pas un geste que le serveur refuse** : « Supprimer » sur une ligne utilisée, un
  bouton « Enregistrer et envoyer » qui n'envoie rien, « sauvegardé » qui remet l'ancienne valeur. Le geste
  refusé reste visible, GRISÉ, avec sa raison ÉCRITE et le geste possible (une infobulle ne se lit pas au
  téléphone) ; la règle se lit sur ce que le serveur sert (compteur d'usage, motif de refus servi par la MÊME
  fonction que le 409), jamais recalculée ; donnée absente ⇒ geste offert, le serveur reste juge (magasin,
  critique UI/UX C4, 2026-11-29).
- **Un échec de lecture se dit UNE fois** : un écran qui rend déjà un bloc d'échec (« Lecture impossible »,
  bandeau) ne pose pas de toast en plus — le bloc s'annonce lui-même (`role="alert"`). Et `notify` (≥ 0.9.9)
  ne repose pas un toast identique posé il y a moins de 1,5 s et encore affiché : une panne qui fait échouer
  trois requêtes ne les empile plus sur le titre au téléphone, mais un nouvel essai qui échoue se voit.
- **Écrans de GESTION au téléphone : « bureau d'abord », ASSUMÉ ; écrans du TERRAIN soignés au
  téléphone.** Les écrans qui vivent au téléphone (comptage en rayon, réception, pertes, DLC, journée
  du vendeur) s'y corrigent au moindre défaut. Les écrans de gestion (analyses, factures, paramètres…)
  y sont seulement LISIBLES — rien ne déborde, rien n'est rogné ni hors d'atteinte — sans être repensés
  pour le doigt ; on n'y corrige qu'un vrai blocage signalé (magasin, décision D1 du 2026-11-30).
- **Couleur de TEXTE : le nom NU, jamais une nuance** : `c="danger"` lit `--mantine-color-danger-text`,
  qu'une app peut poser PAR THÈME (`extras` de `makeCssVars`, nuance étalonnée sur ses fonds réels) ;
  `c="danger.7"` rend la même teinte dans les deux thèmes et tombait à 1,65-3,1:1 en sombre (176 sites
  dans magasin). Une garde de source refuse la nuance, y compris COMPOSÉE (`` `${c}.7` ``).
- **Un sens ne repose jamais sur la SEULE couleur** : une teinte qui distingue une valeur (stock
  théorique, estimé) peut se confondre avec le texte courant dans un autre thème — la FORME porte le sens
  (italique, libellé, icône), la couleur l'accompagne (magasin, D19 du 2026-11-30).
- **Sur un fond déjà TEINTÉ, le texte reste neutre ; le fond et une ICÔNE portent le ton** : alerte et
  succès n'atteignent pas 4,5:1 sur un lavis de tuile en clair (3,3-3,9:1), et aucune nuance de leur rampe
  n'y suffit. Le chiffre s'écrit en couleur neutre, la tuile prend la bordure du ton et une icône (élément
  non textuel : 3:1, mesuré) ; la liste des tons interdits se RECALCULE au banc, jamais recopiée
  (magasin, D18, `GlanceTile` `tone`).
- **Une teinte dont aucune nuance n'atteint 4,5:1 sur la page n'est pas une couleur de TEXTE** : elle reste
  aux fonds et aux graphes, et ses textes passent à la teinte sémantique voisine qui tient (l'orange de
  Mantine → l'ambre `warning` dans magasin, D20). La retirer de la table des tons fait refuser son nom par
  `tsc` dans toute carte typée.
- **Placeholder : lisible ET distinct d'une valeur** : le socle relève `--mantine-color-placeholder`
  (≈ 4,6:1 clair, 4,85:1 sombre, ≥ 0.9.10) et sa feuille globale `@gradilis/ui/styles.css` le met en
  ITALIQUE — à importer une fois, après `@mantine/core/styles.css`. Un placeholder ne doit jamais se lire
  comme une valeur : la forme le dit, pas seulement une couleur plus pâle (D21).

- **Jamais `light-dark()` ni `color-mix()` en style INLINE** (ni dans une feuille injectée à l'exécution) :
  seules les FEUILLES sont transpilées (Lightning CSS) ; sous une cible de build ancienne (chrome87 /
  safari14), la déclaration entière est rejetée et l'élément perd son fond. Une variable posée PAR THÈME
  (`makeCssVars` extras, valeurs calculées en JS au besoin), un jeton du socle (`--gradilis-border`,
  `--gradilis-bg-subtle`, `--gradilis-focus` ≥ 0.9.12) ou une classe de `*.module.css`. Garde de source
  qui retire les commentaires LIGNE PAR LIGNE (un `image/*` dans une chaîne ouvre un faux `/*`) — magasin,
  audit H-CO8, `theme/inlineCssFunctions.guard.test.ts`.
- **Un sens = UN nom de charte, jamais une rampe brute de Mantine** (`red`, `yellow`, `orange`, `green`,
  `teal`…) : en variante `light`, Mantine écrit la nuance 9 sur la 1 (jaune 2,69:1, orange 3,62). Une ICÔNE
  d'état lit la couleur de texte par thème (`var(--mantine-color-<nom>-text)`), jamais une nuance fixe —
  magasin, audit H-CO1/H-CO3, `theme/rawRamps.guard.test.ts`.
- **Chemin critique sous Vite 8 / Rolldown : un groupe `codeSplitting.groups` CAPTE les dépendances de ce
  qu'il capte** (`includeDependenciesRecursively`, vrai par défaut), au premier déclaré à priorité égale.
  Déclaré en tête, le groupe d'une lib PARESSEUSE (recharts) emportait des morceaux de React et de Mantine :
  tout le démarrage l'importait, et un `lazy()` ne sortait rien. Groupe d'une lib paresseuse EN DERNIER,
  regex limitée au code (`esm`, jamais la feuille de style), dépendances partagées rangées avec React ;
  vérifier sur `.vite/manifest.json` qu'aucun chunk de la fermeture de l'entrée n'importe le groupe. Une
  garde de source sur le graphe d'imports ne VOIT PAS ce cas (magasin, audit C1b : 1 284 → 845 Ko gzip).

## 3. Tests front

- **`as unknown as T` désarme le typecheck**, et les fixtures d'un client API moqué ne sont pas
  vérifiées contre les types réels : un champ renommé côté API reste vert. Typer les fixtures
  sur les types de l'API.
- **`tsc --noEmit` peut exclure les fichiers de test** selon la configuration : seule
  l'exécution de la suite prouve qu'ils compilent.
- **`vi.mock` d'un module utilitaire doit être partiel** (`importOriginal`) : sinon tout ce que
  le module exporte d'autre devient `undefined` dans le test.
- **`notify.promise(p, { loading, success, error? })`** pour une promesse simple succès/erreur
  (construit sur `loading`/`resolve`, jamais `notifications.promise`) ; l'issue partielle
  (`'warning'`) reste sur `loading`/`resolve`.
- **Tooltip en test happy-dom** : Mantine 9.7 cache toutes les bulles (cibles de taille 0) ;
  poser `hideDetached: false` sur le `Tooltip` du thème de test, sans `env="test"` qui
  désactive les portails.
- **Un garde-fou qu'on n'a jamais vu rougir n'en est pas un** : casser volontairement le code
  protégé, constater le rouge, restaurer. Un test vacueux se propage par copie : corriger tous
  ses frères.
- **Jamais de verdict à travers un pipe** (`npm test | grep …`, `| tail`) : le code de sortie
  est celui du dernier maillon. Lire celui de la commande de test.
- **Un « unhandled error » de Vitest nomme un témoin, pas forcément le coupable** ; un rouge
  intermittent peut venir de la charge machine : rejouer le fichier isolé avant de conclure.
- **Un `setState` hors `act()` n'est pas vidé, donc un banc de performance peut être VACUEUX** :
  un test qui compte les rendus d'une page pendant une rafale d'évènements fabriqués reste VERT
  même après avoir rebranché l'état sur la page hôte. Envelopper le geste dans `act()`, puis
  revoir la mutation ROUGE — sinon le banc n'éprouve rien.
- **Une aide de test qui fabrique un évènement doit poser TOUS les champs que le code lit.** Un
  `TouchEvent` maison sans `clientX` donne un `dx` à `NaN`, et `dy > Math.abs(NaN)` est **faux** :
  toute la logique part dans la branche d'abandon, en silence. Le symptôme est une volée de bancs
  existants qui rougissent sur un code pourtant juste — chercher le champ absent, pas la règle.
- **Un `Drawer` Mantine fermé mais gardé monté (`keepMounted`) n'est pas inerte, et jsdom ne le montre pas**
  (magasin, 08/11/2026). Fermé, il passe en `Activity hidden` : ses refs se détachent, mais son
  `<section role=dialog>` reste dans le DOM. Un autre tiroir qui compte « les dialogues au-dessus de moi » refuse
  alors de se fermer (constaté en recette, invisible aux bancs). `env="test"` saute la Transition, donc ce régime
  n'existe pas en jsdom : rendre sous `<MantineProvider env="default">` les bancs qui en dépendent, et prouver en
  navigateur. Ne pas garder un tiroir monté pour conserver un état : rendu conditionnel, état ailleurs. Et ne compter
  que les dialogues réellement visibles (`checkVisibility`). Un `Drawer` monté DÉJÀ ouvert saute son animation
  d'entrée : un `useEffect` ne suffit pas (le `Portal` monte en effet de mise en page), attendre une image
  (`requestAnimationFrame`).
- Séparer les tests purs (environnement `node`) des tests qui rendent du DOM : plus rapides,
  et la frontière `.test.ts` / `.test.tsx` se maintient seule.
- Accessibilité : `vitest-axe` sur les composants, passe axe-core sur les écrans ; mesurer le
  mode sombre séparément, le clair corrigé ne dit rien du sombre.
- **Accélérer une suite vitest : mesurer les phases avant de toucher au setup** (magasin, 27/10/2026).
  - Le setup commun pesait 27 % du temps de la suite, mais ce n'étaient pas les matchers. C'était le
    graphe Mantine / `@gradilis/ui` chargé dans CHAQUE fichier isolé. Retirer l'import du setup
    DÉPLACE le coût vers l'import, le total ne bouge pas.
  - Le levier sûr est **`userEvent.setup({ delay: null })` par défaut**, par un `vi.mock` de
    `@testing-library/user-event` dans le setup (`{ delay: null, ...opts }` respecte un délai
    explicite) : −8 % de temps de test, mesuré.
  - ⚠️⚠️ Ce levier **démasque des courses** : le délai par frappe laissait aux fetchs le temps de
    répondre. 5 tests sur 12 135 cliquaient sur un bouton encore désactivé ou tapaient avant
    l'arrivée des données. Les corriger en attendant l'état prêt (`toBeEnabled`, `findBy…`,
    `getByDisplayValue`), jamais en remettant un délai. Une course démasquée peut aussi désigner un
    défaut d'écran réel, par exemple une saisie possible avant le chargement d'un défaut serveur.
  - `isolate: false` sur les fichiers DOM : des centaines de rouges dès que des fichiers font des
    `vi.mock` de contextes. `vmThreads` / `vmForks` : perdants. `threads` contre `forks` : −4 %
    seulement.

## 4. Revue

- Réviser **avant** de merger. Sur un changement d'écran, rejouer aussi les tests des visites
  guidées ou parcours qui l'ancrent.
- Une affirmation sur les internes d'une lib (Mantine, React Router…) n'entre dans une
  doctrine qu'après mesure : lire la doc à jour, ou écrire le test qui la prouve.
- **Une garde de source qui cherche des littéraux rate les valeurs composées** (magasin,
  2026-11-30) : `c="ampBrique.7"` était refusé, mais `` c={`${color}.7`} `` passait, et un texte
  restait à 2,64:1 en sombre. Après avoir écrit une garde, chercher à la main les formes qu'elle
  ne voit pas (gabarit, concaténation, table de correspondance), et la muter sur l'une d'elles.
- **Un bouton se conditionne au prédicat serveur de CE geste**, jamais à un indicateur plus
  large (magasin, 2026-11-30) : « Tout fusionner » s'appuyait sur « une issue existe », et
  l'annulation en est une ⇒ bouton offert, route en 422. Le serveur sert un booléen par geste,
  et les bancs mockent ce booléen, faute de quoi chaque banc reste cohérent avec son propre scénario.
- **Une saisie numérique filtrée PENDANT la frappe** (zéros de tête, séparateurs) ne se juge
  pas sur `input.value` en croyant lire le texte tapé : sonder la valeur réelle du champ avant
  de bâtir une règle dessus (magasin, 2026-11-30 : un EAN-8 commençant par 0 arrive à 7 chiffres).

### Tirer-pour-rafraîchir, et la famille de défauts qu'il révèle

Lot A5 de Gradilis Magasin, 2026-10-21 : sept constats, dont quatre sont **génériques**.

- ⚠️⚠️ **`isFetching` n'est pas « l'utilisateur attend quelque chose qu'il a demandé ».** C'est vrai
  au chargement initial ET à chaque page, tri, filtre ou recherche. Un retour visuel câblé dessus
  apparaît donc partout, y compris là où le geste qui le justifie n'existe pas — et il double l'état
  `loading` du bouton d'à côté. Un retour visuel de GESTE se conditionne au geste, jamais à l'état
  de la requête : compter les déclenchements, et n'afficher que la lecture née de l'un d'eux.
- ⚠️⚠️ **Un compteur dans un store de MODULE ne retombe jamais à zéro : seuls ses INCRÉMENTS
  depuis le montage ont un sens.** Lire sa valeur absolue (`triggers > 0`) rouvre exactement le
  défaut précédent par une autre porte — un composant monté plus tard croit hériter du
  déclenchement d'un autre écran. Poser une ligne de base au montage (`useRef(read())`).
- ⚠️⚠️ **Un geste tactile se décide sur un AXE, une seule fois, et ne se rejuge plus.** Appeler
  `preventDefault()` dès que `dy > 0` vole le panning natif pour **toute la séquence** : un
  balayage horizontal dans une table large emporte toujours quelques pixels de dérive verticale,
  et la table devient impossible à parcourir. Verrouiller l'axe à ~8 px (`dy > |dx|`), et traiter
  un ancêtre déjà défilé **horizontalement** (`scrollLeft > 0`) comme un `scrollTop > 0`.
- ⚠️⚠️ **Neutraliser un geste natif se fait en JS (`touchmove` non passif + `preventDefault`),
  jamais en CSS (`overscroll-behavior`).** Si l'application est figée, l'écouteur ne tourne plus et
  le comportement natif REPREND la main : l'échappatoire survit gratuitement. Le CSS, lui, tiendrait
  toujours — et en application installée, sans barre d'adresse, il retirerait le filet au moment
  précis où il sert. Prix à connaître : `{ passive: false }` explicite, les écouteurs tactiles de
  `document` étant passifs par défaut.
- ⚠️ **Une distance qui change à chaque `touchmove` ne passe PAS par l'état de la page hôte** :
  elle vit dans un store de module auquel seul l'indicateur s'abonne (`useSyncExternalStore`).
  Sinon la page entière — table, groupes, tuiles — se re-rend à chaque pixel, sur le seul appareil
  où le geste existe.
- ⚠️ **Les écouteurs posés sur `document` captent aussi ce qui se passe AU-DESSUS** : un
  `[role="dialog"]` présent doit désarmer, sans quoi le geste agit sur la liste cachée dessous.
- ⚠️ **Un garde de source qui lit une balise JSX ne peut pas se contenter de `/<Composant[^>]*prop/`** :
  `[^>]*` ne traverse pas un `>`, donc une prop contenant `=>` écrite avant celle qu'on cherche fait
  sortir le fichier de la population — et l'anti-vacuité reste verte tant que les fichiers
  d'aujourd'hui placent la prop en premier. Lire la balise entière en comptant les accolades.

### Recette NAVIGATEUR — deux sondes qui rendent un faux NÉGATIF silencieux

Les deux ont été payées, et l'erreur se lit comme un défaut du PRODUIT, pas de la sonde.

- **Patcher `window.fetch` ne voit AUCUNE requête d'une app en axios** (donc
  `XMLHttpRequest`) : la sonde rend une liste vide, qui se lit « le bouton ne fait rien ».
  Mesurer le réseau par l'écouteur du navigateur (`page.on('request')`), qui voit les deux
  transports — jamais par un patch du client HTTP.
- **Chercher un libellé d'ÉTAT ne prouve pas la présence d'un composant** : une brique de
  fraîcheur affiche « à jour à l'instant » juste après une lecture (pas « il y a N min »), et
  son bouton peut être une icône SANS texte. Mesurer la présence par le **nom accessible**
  (`button[aria-label="…"]`), qui ne dépend pas de l'état.
- **Avant de rapporter une ABSENCE, poser la contre-épreuve** là où la chose est censée être :
  une sonde muette et une fonctionnalité manquante se ressemblent trait pour trait.
