# @gradilis/ui

Design system **Gradilis** — socle Mantine v9 **agnostique de marque**, partagé par les
applications Gradilis (magasin, pépinière, verger, …). Source unique de la charte
graphique : thème, tokens sémantiques, formatage fr-FR, primitives, page-vitrine `canon`
et châssis `spatial`.

> Repo dédié, versionné par tags git. Consommé par **toutes** les apps Gradilis
> (magasin, pépinière, verger, et les apps legacy en cours de modernisation :
> logistique, personnel).

## Écosystème & gouvernance

Ce repo est la **stratégie de consommation retenue** pour la charte Gradilis :
chaque app l'installe en **git-dep + tag** (ci-dessous). L'ancienne approche par
**vendoring** (recopier les tokens dans chaque app) est **abandonnée** — toute app
qui aurait vendoré le thème doit basculer sur ce package.

Ce package **implémente** la charte de gouvernance UI/UX transverse de l'écosystème
(couleurs chiffrées, typographie, WCAG AA, interdits) ; les do/don't opérationnels
sont dans [`DESIGN.md`](./DESIGN.md).

## Points d'entrée (subpaths)

| Import | Contenu |
|---|---|
| `@gradilis/ui` | thème (`createGradilisTheme`), tokens sémantiques, `notify`/`openConfirm`, primitives (`Num`, `PageBreadcrumb`, `FittedDataTable`), états d'écran (`EmptyState`, `ErrorState`, `StatusScreen`, `PageSkeleton`), hooks tableaux, `GradilisLabelsProvider` |
| `@gradilis/ui/format` | formatage fr-FR (€ au centime, arrondi ou unitaire, nombres, quantités sans zéros forcés, dates), localisation datatable |
| `@gradilis/ui/canon` | référence visuelle vivante de la charte, montée par chaque app avec **son** thème |
| `@gradilis/ui/spatial` | châssis pan/zoom (minimap, HUD, calques) — peers optionnels, opt-in |

## Consommation (git-dep + tags)

Dans le `package.json` d'une app :

```jsonc
"dependencies": {
  "@gradilis/ui": "github:kurokay/gradilis-ui#v0.8.0"
}
```

(La forme longue `git+https://github.com/kurokay/gradilis-ui.git#vX.Y.Z` est équivalente.)

⚠️ **Les `peerDependencies` fixent les majeures de l'app consommatrice** (Node 24,
Mantine ≥ 9.6, `react-router` ≥ 7 si `spatial`, zod 3.25 ou 4). Monter le tag peut donc
exiger des montées dans l'app : lire `npm ls --all` après l'installation, un `npm install`
qui réussit ne suffit pas à le prouver.

Feuille globale (≥ 0.9.10), à importer UNE fois dans l'entrée de l'app, après les feuilles Mantine :

```ts
import '@mantine/core/styles.css';
import '@gradilis/ui/styles.css'; // ce qu'une variable CSS ne peut pas dire (placeholder en italique)
```

`npm install` clone le repo au tag, puis le script `prepare` compile `dist/` automatiquement
(rien de compilé n'est commité). Chaque app **épingle** sa version — aucune app n'est
impactée tant qu'on ne monte pas son tag.

### Marque : chaque app injecte ses tokens

Le socle ne contient **aucune couleur de marque figée**. L'app fabrique son thème :

```ts
import { createGradilisTheme } from '@gradilis/ui';
import { tokens } from './theme/tokens'; // rampes propres à l'app

export const theme = createGradilisTheme(tokens);
```

## Développement

```bash
npm install       # installe les deps + build dist/ (prepare)
npm run build     # tsc -p tsconfig.build.json → dist/ (JS + .d.ts)
npm run typecheck # tsc --noEmit
npm run test      # vitest
```

## Publier une nouvelle version

```bash
git commit -am "feat: …"
git tag vX.Y.Z
git push --tags
# puis, dans chaque app à mettre à jour : bump du tag dans package.json + npm install
```

## Auth builds (Dokploy, CI, clones)

Repo **public** : le clone HTTPS est **anonyme** — aucune clé, aucun secret, ni en
local, ni en CI, ni dans les builds Dokploy. Le contenu se limite à la charte
graphique (thème, tokens sémantiques, primitives génériques) : aucun secret, aucune
donnée métier, aucune logique applicative. Les tokens de marque de chaque app
restent dans l'app.

## Peer dependencies

Mantine v9 (`core`, `hooks`, `charts`, `dates`, `form`, `modals`, `notifications`),
`@tabler/icons-react`, `dayjs`, `mantine-datatable`, `mantine-form-zod-resolver`, `react`,
`react-dom`, `zod`. Optionnelles (subpath `spatial`) : `react-zoom-pan-pinch`,
`react-router` (v7+ — **plus** `react-router-dom`, depuis v0.7.0). Runtime : Node 24
(`engines`). Les bornes exactes font foi dans `package.json`, pas ici.

Règles d'usage détaillées de la charte : voir [`DESIGN.md`](./DESIGN.md).
Pratiques de développement et de test front : [`PRATIQUES-FRONT.md`](./PRATIQUES-FRONT.md).

## Tests visuels du canon

Filet de non-régression du rendu de `src/canon/` (Playwright + captures d'écran),
séparé de `npm test` (vitest, rapide, sans navigateur) :

```bash
npm run test:visual          # compare aux références commitées
npm run test:visual:update   # régénère les références (après avoir REGARDÉ les écarts)
```

**Quand les lancer** : avant de poser un tag — un changement de rendu du socle doit
se voir ici, pas être découvert en recette dans une app consommatrice.

**Comment mettre à jour les références** : `npm run test:visual` d'abord pour voir le
diff — trois PNG par capture en écart (`*-actual.png`/`*-expected.png`/`*-diff.png`)
sous `test-results/`, et un rapport HTML consultable sous `playwright-report/`
(`npx playwright show-report`), aucun des deux commité ; si le changement est
VOULU, `npm run test:visual:update` puis relire les PNG modifiés avant de committer
`visual/__screenshots__/`.

**Ce qu'ils couvrent** : les 7 sections de `src/canon/` (`CanonAppShell`,
`CanonTable`, `CanonForm`, `CanonKPI`, `CanonStates`, `CanonColors`,
`CanonSpatial`) × 2 marques (le vert Pépinière réel + une marque olive FACTICE,
`visual/brands.ts` — aucune couleur de marque d'une app consommatrice n'entre
dans ce dépôt public) × 2 schémas (clair/sombre) = 28 captures, servies par un
petit banc Vite (`visual/`, jamais publié — voir `visual/README.md`).

**Ce qu'ils ne couvrent PAS** :
- les interactions (survol, focus, drag du plateau spatial, tri de table) —
  seul l'état initial de chaque section est capturé ;
- toute app consommatrice (ses propres écrans, ses propres tokens de marque) ;
- **les polices** : Source Sans 3 (référencée par défaut par le socle depuis la v0.9.7) n'est ni une
  police système ni une dépendance de ce paquet ; le banc épingle une pile
  explicite et INSTALLÉE sur la machine qui régénère (`visual/brands.ts`) pour
  que deux runs consécutifs SUR CETTE MACHINE soient identiques — mais les
  références PNG elles-mêmes restent dépendantes des polices disponibles sur
  la machine qui les a produites ; les régénérer sur une autre machine peut
  produire un diff de rendu de texte qui n'a rien à voir avec le socle ;
- **le navigateur** : capturé avec Chrome système (`/usr/bin/google-chrome`,
  version **153.0.8010.36** au moment des références), jamais le Chromium
  téléchargé par Playwright (absent de cette machine, bac à sable cassé sous ce
  montage) — une mise à jour de Chrome système peut à elle seule invalider les
  références ;
- **le système d'exploitation** : le suffixe `-chromium-linux` du nom des PNG
  de référence (`playwright.config.ts` → `projects[0].name`, résolu par
  Playwright à partir de l'OS d'exécution) rend les références **absentes**,
  pas différentes, sur un run macOS/Windows — `test:visual` régénérerait tout
  au lieu de comparer ;
- **le sous-pixel exact** : `expect.toHaveScreenshot` (`playwright.config.ts`)
  sépare deux tolérances qui gardent des rôles distincts (détail dans le
  commentaire du fichier) — `threshold` (delta de teinte pixel-à-pixel)
  absorbe un décalage de NUANCE étalé sur beaucoup de pixels, `maxDiffPixels`
  absorbe l'antialiasing localisé d'un bord. `threshold: 0` (aucune marge de
  teinte), `maxDiffPixels: 24` conservé : deux runs consécutifs identiques
  restent VERTS sur cette machine (bruit de teinte nul, mesuré) — la marge de
  `threshold: 0.01` retenue protège donc une machine moins déterministe, pas
  un bruit constaté ici. Contrepartie éprouvée : un décalage de ~15 valeurs
  RGB sur UNE seule nuance sémantique (`succes[9]`, lue par le variant
  `light` — texte en schéma clair, FOND assombri en schéma sombre,
  `get-css-color-variables.mjs`) fait échouer Couleurs (les 4 captures, hex
  affiché) ET Tableau/KPI/États dans les DEUX schémas (badges et alertes) —
  le premier essai à `threshold: 0.05` avait manqué les pendants sombres
  (delta trop petit pour ce seuil trop lâche), ce qui a fait baisser
  `threshold` à `0.01`. Formulaire/Spatial/AppShell restent verts (ne rendent
  pas cette couleur). Le radius `md` (8px→24px, mutation large) fait lui
  échouer 24/28 captures. Le filet est donc sensible à un décalage de nuance
  RÉALISTE sur les DEUX schémas — pas seulement à un changement de teinte
  grossier — sans jamais rougir entre deux runs identiques.

## Journal des versions

- **v0.9.13** — `mantine-datatable` : plage élargie à la majeure (`>=9.4.0 <10`, au lieu de `~9.4.0`), éprouvé en 9.9.3
  avec Mantine 9.9.3. Node 26 admis (`engines` `>=24 <27`). Aucun changement de code.
- **v0.9.12** — jeton de focus `--gradilis-focus` posé par thème (couleur primaire, indice 7 en clair et 3 en
  sombre : 3:1 contre la page dans les deux, garde `contrast.test.ts`) ; la `Minimap` ne fige plus de fond clair
  ni la rampe `gradilisGreen` de la pépinière (absente d'un autre thème : son cadre n'était pas dessiné) — fond
  `--gradilis-bg-subtle`, cadre `--gradilis-focus` (audit technique du magasin H-CO13, 2026-12-02). Action dans
  une app : aucune ; un anneau de focus maison peut lire `var(--gradilis-focus)`.
- **v0.9.11** — accessibilité (audit technique du magasin, 2026-12-02). (A3) `semWarning[9]` #a76700 →
  **#8f5700** : c'est le TEXTE des variantes `light` (badges, alertes « alerte »/`warning`), posé sur idx1 —
  3,95 → 5,13:1. Garde `contrast.test.ts` : idx9 sur idx1 et idx0 ≥ 4,5:1 pour CHAQUE rampe du thème, des
  deux marques. (A6) nom accessible du bouton « Auto » des tables : il commence par le texte visible
  (« Auto : ajuster… », WCAG 2.5.3) ; garde dans `labels.test.tsx`. Action dans une app qui SURCHARGE ce
  libellé par le provider : faire commencer son `ariaLabel` par son `label`.
- **v0.9.10** — placeholder des champs LISIBLE et distinct d'une valeur (D21, critique UI/UX du magasin,
  2026-11-30). `makeCssVars` pose `--mantine-color-placeholder` : `gradilisGray[5]` en clair (2,07 →
  4,58:1 sur le fond blanc d'un champ), `#9c9a9a` en sombre (2,47 → 4,85:1 sur `dark-6`). Et une
  feuille GLOBALE `@gradilis/ui/styles.css` (nouvel export, `sideEffects: ["*.css"]`) met le
  placeholder en ITALIQUE — `input`/`textarea::placeholder` et `Input.Placeholder` — pour que la
  forme, pas la seule couleur, dise « ceci n'est pas une valeur ». Action dans les apps : importer
  `@gradilis/ui/styles.css` une fois, APRÈS `@mantine/core/styles.css` (sans l'import : couleur
  relevée, pas d'italique). Tests visuels : les captures à champ (Formulaire) changent de nuance de
  placeholder et passent en italique — références à régénérer (`npm run test:visual:update`).
- **v0.9.9** — `notify` : une RAFALE de toasts identiques n'en pose qu'un. Un toast dont le message
  est une chaîne n'est pas reposé si le même (niveau, titre, message) l'a été il y a moins de 1,5 s
  et qu'il est encore affiché : une panne qui fait échouer trois requêtes ne pose plus trois
  « Erreur — Erreur interne » empilés sur le titre (constat au téléphone, critique UI/UX du magasin,
  2026-11-29). Au-delà, un nouvel essai qui échoue à l'identique se voit. Un `id` passé par
  l'appelant désarme la déduplication. `resetNotifyDedup()` exporté (tests). Action dans les apps :
  aucune, sauf un banc qui poserait deux fois le même toast SANS vider le magasin entre les deux.
- **v0.9.8** — thème : `cursorType: 'pointer'`. Depuis Mantine 9.8.1, le CSS de `Button`, `ActionIcon`,
  `Anchor`, `UnstyledButton`, `SegmentedControl`… ne porte plus `cursor: pointer` : il lit
  `var(--mantine-cursor-type)`, que le thème par défaut règle sur `'default'`. Sans ce réglage, une app
  qui monte en 9.8 perd la main au survol de tous ses boutons et liens, sans qu'aucun test ne le voie.
  Cases à cocher, radios et interrupteurs prennent eux aussi la main. `GRADILIS_UI_VERSION` réalignée
  (elle était restée à `0.9.6` dans la v0.9.7). Action dans les apps : aucune ; une app qui avait posé
  `cursorType` dans son propre thème peut le retirer.
- **v0.9.6** — `useAutoPageSize` : plus de « Maximum update depth exceeded » quand la hauteur de ligne
  dépend du nombre de lignes (cellule qui s'enroule en `table-layout: auto`, magasin `/deliveries` :
  taille 13 ↔ 10 sans point fixe). (1) `rowHeightFallback` se lit par une ref : persister `onRowHeight`
  et le repasser en repli ne relance plus la mesure dans le même commit (la cascade synchrone).
  (2) Sous une même clé (fenêtre, haut et largeur de la table, texte de la 1ʳᵉ ligne), une taille déjà
  appliquée qui revient EN MONTANT n'est plus appliquée : on reste sur la plus petite. Une recherche,
  un tri, une autre page ou un panneau replié changent la clé. Action dans les apps : aucune (`noWrap`
  sur les colonnes de texte libre reste conseillé).
- **v0.9.5** — `useAutoPageSize` / `computeAutoFit` : au plancher `minRows` (place insuffisante pour plus de
  lignes, typiquement au téléphone), la hauteur n'est plus imposée (`height: 0`) — la table prend sa hauteur
  NATURELLE. Forcer `en-tête + pied + minRows × rowH` laissait un vide sous les lignes, `rowH` étant la hauteur
  de la 1ʳᵉ ligne, plus haute quand elle passe à la ligne. Action dans les apps : aucune.
- **v0.9.4** — `notify.promise(p, { loading, success, error? }, opts?)` : le pattern
  « chargement → succès/erreur » autour d'une promesse, construit sur `loading`/`resolve`
  (icône, `role`, nom du bouton fermer et priorité des erreurs conservés) ; retourne la promesse
  d'origine, qui reste rejetée en cas d'échec ; pas d'issue `'warning'` (cas partiel : rester sur
  `loading`/`resolve`). `NOTIFICATIONS_PROVIDER_PROPS` gagne `withAutoCloseProgress: true`
  (barre de progression des toasts, Mantine ≥ 9.7 ; ignorée en 9.6, peers inchangés).
  devDependencies Mantine `~9.7.1`. Action dans les apps : aucune obligatoire ; convention :
  `notify.promise` pour une promesse simple succès/erreur.
- **v0.9.3** — `<Num regime>` rend montant et marqueur (« HT », « TTC », « TVA ») dans
  UN seul `span` au lieu d'un fragment. Dans un parent flex, le fragment faisait deux items :
  sous `Group justify="space-between"`, le montant tombait au milieu et le marqueur restait
  seul au bord droit. Le marqueur reste frère de la valeur, hors de la classe de floutage.
  Aucune action requise dans les apps.
- **v0.9.2** — `notify` : le bouton de fermeture des toasts a un nom accessible,
  « Fermer la notification » (la croix de Mantine n'en avait aucun : axe `button-name`,
  critique, sur chaque toast affiché). Toutes les variantes (`success`, `error` — chaîne
  ou exception —, `warning`, `info`, `resolve` à ses trois issues, `loading` si sa croix
  est rétablie). Un `closeButtonProps` passé par l'appelant complète ce nom sans
  l'effacer (son propre `aria-label` prime). Aucune action requise dans les apps.
  Inclut aussi les tests de non-régression visuelle du canon (Playwright, Chrome
  système, 28 captures section × marque × schéma, voir § ci-dessus) — outillage de
  développement seulement, sans changement de comportement.
- **v0.9.1** — `EmptyState` reconstruit sur le composant `EmptyState` de Mantine 9.6
  (médaillon 96 px, icône 48 px, titre 600/lg) ; `ErrorState` en hérite. `useAutoPageSize` :
  `ready` seulement une fois en-tête, pied de pagination et vraie ligne mesurés (plus de
  tailles successives au premier rendu d'une liste serveur). `format` : une valeur non
  numérique (chaîne `'abc'`) rend le placeholder `—` au lieu de « NaN ». `FittedDataTable` :
  le recalage de page n'est suspendu que pendant `fetching` — un total de 0 hors chargement
  ramène en page 1 (passer `fetching` si la table reçoit 0 pendant son chargement).
- **v0.9.0** — `notify` : priorités d'affichage (erreur > avertissement > succès/info,
  chargement au niveau erreur) et issue `'warning'` de `resolve`. `Num` : prop `regime`
  (HT/TTC/TVA), `configureNum({ regimeLabel, guardMoneyRegime })`. `FittedDataTable` :
  libellés via `GradilisLabelsProvider` (section `dataTable`), pas de recalage de page
  pendant un chargement, `fit.enabled`. `useTablePrefs`/`useTableAutoFit` : `sortValues`,
  `revalidateKey`. Nouveaux composants d'état `EmptyState`, `ErrorState`, `StatusScreen`,
  `PageSkeleton` (section de libellés `states`). `format` : `formatQuantiteLibre`,
  `formatEURArrondi`, `formatPrixUnitaire`. ⚠️ Peers Mantine relevés à `>=9.6.0` ;
  ⚠️ `FittedDataTable` refuse désormais au typage `paginationText`/`loadingText`/
  `recordsPerPageLabel` (ils étaient déjà ignorés à l'exécution depuis ce même tag).
