import {
  createTheme,
  defaultVariantColorsResolver,
  getPrimaryShade,
  isLightColor,
  parseThemeColor,
  rem,
  type CSSVariablesResolver,
  type MantineColorsTuple,
  type MantineThemeOverride,
  type VariantColorsResolver,
} from '@mantine/core';
import {
  gradilisGray,
  semSuccess,
  semWarning,
  semError,
  semInfo,
} from './colors.js';
import {
  gradilisGreen,
  gradilisLime,
  gradilisBrown,
} from './tokens/pepiniere.js';

/**
 * Socle de thème Gradilis — AGNOSTIQUE de marque.
 *
 * Deux couches (plan d'extraction, Étape 2) :
 *   1. FIGÉ dans le socle : structure (typo, espacement, rayons, ombres,
 *      `autoContrast`, `primaryShade`, `respectReducedMotion`) + le neutre
 *      `gradilisGray` + les rampes SÉMANTIQUES sous leurs noms canoniques FR
 *      `succes/alerte/erreur/info`. Ces rampes sont invariantes entre marques
 *      (vérifié : magasin et pépinière partagent les mêmes valeurs).
 *   2. INJECTÉ par l'app : rampes de MARQUE + nom de la primaire + polices.
 *
 * Les composants partagés (`canon`, primitives) référencent les sémantiques par
 * ces noms canoniques — d'où leur appartenance au socle, pas aux tokens.
 */

/** Tokens de marque fournis par l'app consommatrice. */
export interface GradilisThemeTokens {
  /** Nom de la rampe primaire (doit exister dans `brandRamps`). Ex. `'ampOlive'`. */
  primaryColor: string;
  /** Rampes d'identité de la marque (nombre/noms libres). Ex. olive+terracotta+brique+crème, ou vert+lime+brun. */
  brandRamps: Record<string, MantineColorsTuple>;
  /** Piles de polices (optionnel — défauts Source Sans 3 / JetBrains Mono). L'app CHARGE la police
   * elle-même (`@fontsource-variable/source-sans-3`) : le socle ne fait que la NOMMER. */
  fonts?: {
    body?: string;
    monospace?: string;
    headings?: string;
  };
}

// ⚠️⚠️ Le PREMIER nom est celui que déclare le paquet @fontsource-variable chargé par l'app
// (`'Source Sans 3 Variable'`), jamais le nom « commercial » seul : jusqu'à la v0.9.6 la pile
// commençait par `Inter` alors que `@fontsource-variable/inter` déclare `'Inter Variable'` —
// aucune `@font-face` ne portait ce nom, et l'app s'affichait dans la police du SYSTÈME sans que
// rien ne le signale. `"Source Sans 3"` suit, pour une police installée localement.
const DEFAULT_FONTS = {
  body: '"Source Sans 3 Variable", "Source Sans 3", system-ui, -apple-system, "Segoe UI", sans-serif',
  monospace: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  headings: '"Source Sans 3 Variable", "Source Sans 3", system-ui, sans-serif',
} as const;

/** Rampes sémantiques FIGÉES du socle, sous les noms canoniques FR. */
const SEMANTIC_RAMPS = {
  succes: semSuccess,
  alerte: semWarning,
  erreur: semError,
  info: semInfo,
} as const;

/**
 * Résolveur de variantes — corrige `autoContrast` sur les contrôles PLEINS.
 *
 * ⚠️⚠️ Sans ça, `primaryShade` ne peut pas différer entre les deux schémas, et
 * le piège est SILENCIEUX. Mécanique exacte (Mantine v9) :
 *
 *   - le FOND d'un contrôle plein est une variable CSS, donc résolue PAR SCHÉMA :
 *     `var(--mantine-color-<c>-filled)` vaut la teinte sombre en sombre ;
 *   - la couleur du LIBELLÉ, elle, est décidée UNE SEULE FOIS à la construction
 *     du style, par `parseThemeColor`, qui appelle
 *     `getPrimaryShade(theme, colorScheme || 'light')` — et `colorScheme` n'est
 *     pas transmis ici, donc c'est TOUJOURS l'indice du schéma CLAIR qui décide.
 *
 * Conséquence : dès que les deux indices tombent de part et d'autre de
 * `luminanceThreshold`, le libellé est choisi pour un fond qui n'est pas celui
 * qui sera peint. Mesuré : fond ampOlive[3] #aeab94 (clair) avec un libellé
 * BLANC choisi d'après ampOlive[7] #555232 (foncé) → **2,32:1**, sur ~490
 * éléments. Rien ne le signale : ni type, ni avertissement, ni test.
 *
 * On délègue donc tout au résolveur par défaut, et on ne réécrit QUE la couleur
 * du libellé des variantes `filled` sans indice explicite, en la calculant pour
 * CHAQUE schéma et en laissant le CSS trancher au rendu via `light-dark()`.
 */
const gradilisVariantColors: VariantColorsResolver = (input) => {
  const base = defaultVariantColorsResolver(input);
  if (input.variant !== 'filled') return base;

  const parsed = parseThemeColor({ color: input.color, theme: input.theme });
  // Un indice explicite (`color="erreur.7"`) est un choix délibéré de l'appelant :
  // il vaut pour les deux schémas, le défaut Mantine est alors correct.
  if (!parsed.isThemeColor || parsed.shade !== undefined) return base;

  const autoContrast =
    typeof input.autoContrast === 'boolean' ? input.autoContrast : input.theme.autoContrast;
  if (!autoContrast) return base;

  const ramp = input.theme.colors[parsed.color];
  if (!ramp) return base;

  const libelle = (scheme: 'light' | 'dark') =>
    isLightColor(ramp[getPrimaryShade(input.theme, scheme)], input.theme.luminanceThreshold)
      ? 'var(--mantine-color-black)'
      : 'var(--mantine-color-white)';

  const clair = libelle('light');
  const sombre = libelle('dark');
  return {
    ...base,
    // Identiques → pas de `light-dark()` inutile dans le style calculé.
    color: clair === sombre ? clair : `light-dark(${clair}, ${sombre})`,
  };
};

/**
 * Fabrique le thème Mantine Gradilis à partir des tokens de marque.
 * La structure et les sémantiques viennent du socle ; l'app n'apporte que son
 * identité colorée et ses polices.
 */
export function createGradilisTheme(tokens: GradilisThemeTokens): MantineThemeOverride {
  const fonts = { ...DEFAULT_FONTS, ...tokens.fonts };
  return createTheme({
    primaryColor: tokens.primaryColor,
    // Contrôles pleins (boutons) — l'indice DIFFÈRE par schéma, et ce n'est pas
    // une préférence esthétique : un bouton plein doit satisfaire DEUX seuils à
    // la fois, son libellé (4,5:1, WCAG 1.4.3) ET sa propre forme contre le fond
    // de page (3:1, WCAG 1.4.11). Sur fond CLAIR l'idx 7 tient les deux ; sur
    // fond SOMBRE (#242424) il s'effondre à 1,95:1 de forme — le bouton devient
    // invisible en tant que forme, mesuré sur les deux marques :
    //     ampOlive[7]      #555232  forme 1,95:1  libellé blanc 7,96:1
    //     gradilisGreen[7] #00752D  forme 2,65:1  libellé blanc 5,86:1
    // ⚠️ Aucun indice SOMBRE de ces rampes ne satisfait les deux contraintes :
    // plus l'indice fonce, plus le libellé blanc gagne et plus la forme perd.
    // La sortie est de passer de l'autre côté du seuil `luminanceThreshold` —
    // idx 3 a une luminance > 0.3, donc `autoContrast` bascule le libellé en
    // NOIR, et les deux seuils passent largement :
    //     ampOlive[3]      #aeab94  forme 6,69:1  libellé noir 9,05:1
    //     gradilisGreen[3] #77C293  forme 7,33:1  libellé noir 9,92:1
    // C'est le patron standard du mode sombre (contrôle clair, libellé foncé).
    // ⚠️⚠️ NE PAS éclaircir l'indice SOMBRE — essayé, mesuré, ANNULÉ.
    //
    // Le raisonnement qui pousse à le faire est juste : sur fond sombre, l'idx 7
    // ne donne au bouton que 1,95:1 de forme contre la page (WCAG 1.4.11 en
    // demande 3), et le patron habituel du mode sombre est un contrôle CLAIR à
    // libellé foncé. Un passage à `dark: 3` a bien porté la forme à 6,69:1.
    //
    // Il a aussi produit **388 nouveaux échecs AA de TEXTE**, mesurés. Deux
    // causes, la seconde rédhibitoire :
    //   1. le libellé était choisi d'après l'indice CLAIR (corrigé par
    //      `gradilisVariantColors` ci-dessus) ;
    //   2. **45 règles de `@mantine/core/styles.css` écrivent
    //      `color: var(--mantine-color-white)` EN DUR** sur des fonds dérivés de
    //      `-filled` (`Indicator`, entre autres). Aucun résolveur de thème ne les
    //      atteint. Mantine tient pour acquis que `-filled` est une couleur
    //      SOMBRE dans les deux schémas ; un indice clair se bat contre le
    //      framework, et on perd.
    //
    // On garde donc l'idx 7 dans les deux schémas : le libellé tient largement
    // (7,96:1 olive, 5,86:1 vert), la forme reste sous le seuil non textuel —
    // c'est un compromis ASSUMÉ et documenté, pas un oubli. Le bouton reste
    // identifiable par son libellé, qui est du texte à part entière.
    // ⚠️ `gradilisVariantColors` est conservé : il est neutre tant que les deux
    // indices coïncident, et c'est le filet si l'un d'eux bouge un jour.
    primaryShade: { light: 7, dark: 7 },
    autoContrast: true,
    luminanceThreshold: 0.3,
    variantColorResolver: gradilisVariantColors,
    // a11y : respecte `prefers-reduced-motion` (WCAG 2.3.3).
    respectReducedMotion: true,
    // ⚠️⚠️ La MAIN au survol de ce qui se clique — à DIRE ici, Mantine ne la donne plus seul.
    // Jusqu'en 9.7, `Button`, `ActionIcon`, `Anchor`, `UnstyledButton`, `SegmentedControl`,
    // `Accordion`, `Pagination`, `Chip`… écrivaient `cursor: pointer` en dur dans leur CSS.
    // Depuis 9.8.1 (« Fix `theme.cursorType` not affecting some components »), 29 feuilles
    // lisent `var(--mantine-cursor-type)`, dont le défaut du thème est `'default'` : une app
    // qui monte en 9.8 sans ce réglage voit TOUS ses boutons et liens passer à la flèche, sous
    // `tsc` et des bancs verts (jsdom n'applique aucun CSS). Mesuré sur le magasin le
    // 2026-11-28. Effet de bord assumé : cases à cocher, radios et interrupteurs, qui lisaient
    // déjà la variable et montraient la flèche, prennent eux aussi la main. Sans effet sous
    // Mantine < 9.8.1 pour les composants à valeur en dur (ils avaient déjà la main).
    cursorType: 'pointer',

    colors: {
      ...tokens.brandRamps,
      gradilisGray,
      ...SEMANTIC_RAMPS,
    },
    white: '#ffffff',
    black: gradilisGray[9],

    fontFamily: fonts.body,
    fontFamilyMonospace: fonts.monospace,
    headings: {
      fontFamily: fonts.headings,
      fontWeight: '600',
    },
    // Tailles en rem (`rem()` → `calc(Xrem * var(--mantine-scale))`) : respecte
    // le zoom texte du navigateur (WCAG 1.4.4). Base métier dense = 14 px (`sm`).
    fontSizes: {
      xs: rem(12),
      sm: rem(14),
      md: rem(16),
      lg: rem(18),
      xl: rem(22),
    },
    lineHeights: {
      xs: '1.4',
      sm: '1.45',
      md: '1.5',
      lg: '1.5',
      xl: '1.5',
    },
    // Espacement / rayons — grille 4 px (§3.5), en rem (zoom-safe).
    spacing: {
      xs: rem(8),
      sm: rem(12),
      md: rem(16),
      lg: rem(24),
      xl: rem(32),
    },
    radius: {
      xs: rem(4),
      sm: rem(6),
      md: rem(8),
      lg: rem(12),
      xl: rem(16),
    },
    defaultRadius: 'md',
    // Ombres — usage minimal (§3.5), teinte gradilisGray[9].
    shadows: {
      sm: '0 1px 3px rgba(32, 31, 31, 0.08), 0 1px 2px rgba(32, 31, 31, 0.06)',
      md: '0 4px 12px rgba(32, 31, 31, 0.10)',
    },
  });
}

/** Surcharges applicatives des variables CSS (tokens métier propres à une app). */
export interface CssVarsExtras {
  light?: Record<string, string>;
  dark?: Record<string, string>;
}

/**
 * Fabrique le `cssVariablesResolver` à passer à `<MantineProvider>`.
 *
 * Le socle pose les tokens génériques (dérivés des sémantiques figées + de la
 * primaire de marque pour `--gradilis-bg-brand`). Point d'extension `extras` :
 * l'app y ajoute ses tokens métier (ex. magasin `--gradilis-avail-*`,
 * `--gradilis-season-edge`) sans que le socle les connaisse.
 */
export function makeCssVars(
  tokens: GradilisThemeTokens,
  extras: CssVarsExtras = {},
): CSSVariablesResolver {
  const brand = tokens.brandRamps[tokens.primaryColor];
  return () => ({
    variables: {},
    light: {
      // `c="dimmed"` par défaut Mantine (#868E96) = 3,3:1 sur blanc (< AA).
      // Ré-ancré sur la neutre mesurée : gradilisGray[6] #5C5B5A = 6,69:1.
      '--mantine-color-dimmed': gradilisGray[6],
      // Titres de page / d'encart teintés marque. Existe parce que la valeur
      // NE PEUT PAS être un indice fixe : brand[8] donne 10,7:1 sur blanc mais
      // 1,46:1 sur le fond sombre (1,27:1 sur une carte) — invisible. Écrire
      // `c="<marque>.8"` en dur dans une page est donc toujours un bug latent ;
      // ce token est la seule forme correcte, et il évite de répéter un
      // `light-dark()` sur chaque titre.
      '--gradilis-title': brand[8],
      // Placeholder des champs (D21, critique magasin du 2026-11-30). Défaut Mantine `gray-5`
      // #ADB5BD = 2,07:1 sur le fond blanc d'un champ : l'exemple grisé ne se lisait pas.
      // gradilisGray[5] #777575 = 4,58:1 sur ce fond (le seul : aucune app n'emploie les
      // variantes `filled`/`unstyled`, mesuré dans le magasin). Il reste plus CLAIR qu'une valeur
      // saisie, et c'est l'ITALIQUE de `styles.css` qui l'en distingue sans ambiguïté — la
      // couleur seule ne doit pas porter « ceci n'est pas une valeur ».
      '--mantine-color-placeholder': gradilisGray[5],
      '--gradilis-bg-subtle': gradilisGray[0],
      '--gradilis-bg-brand': brand[0],
      '--gradilis-bg-danger': semError[0],
      '--gradilis-bg-warning': semWarning[0],
      '--gradilis-bg-success': semSuccess[0],
      '--gradilis-bg-info': semInfo[0],
      '--gradilis-border': gradilisGray[2],
      '--gradilis-border-muted': gradilisGray[1],
      '--gradilis-icon-muted': gradilisGray[4],
      // Indicateur de focus / de sélection (cadre, anneau) : 3:1 contre la page (WCAG 1.4.11). En clair la
      // couleur primaire pleine (indice 7) ; en sombre elle tombe à 1,95:1 (olive) — d'où l'indice 3, ci-dessous.
      '--gradilis-focus': brand[7],
      ...extras.light,
    },
    // ⚠️⚠️ Bloc SOMBRE — ré-étalonné le 2026-07-31 après audit mesuré.
    //
    // L'ancien bloc portait des hex écrits en dur (#25262b / #2C2E33 / #373A40)
    // qui étaient les valeurs de la rampe `dark` de Mantine **v6/v7**, BLEUTÉES
    // (teinte 220–230°). Mantine v9 a basculé sa rampe sombre en gris neutre
    // (#242424, saturation 0 %) — les tokens n'ont pas suivi. Résultat : trois
    // températures sur le même écran (tokens bleutés + surfaces neutres + marque
    // chaude). C'est la cause de l'impression de « teintes fausses » en sombre.
    //
    // Trois défauts mesurés, corrigés ici :
    //   1. `bg-subtle` était à 1,03:1 du fond de page → littéralement invisible.
    //   2. Les CINQ fonds sémantiques s'écrasaient sur DEUX valeurs
    //      (brand == danger == warning, subtle == info) : toute l'information
    //      portée par la couleur de fond était perdue en sombre.
    //   3. `border` (1,36:1) était plus SOMBRE que la bordure par défaut de
    //      Mantine (dark-4, 1,54:1) → deux tons de bordure sur une même page.
    //
    // Méthode : mélange linéaire d'une teinte dans le fond de page #242424. La
    // luminance reste volontairement basse et PROCHE entre sémantiques (1,14 à
    // 1,53:1) — c'est la TEINTE qui porte le sens, pas la clarté, pour que le
    // texte posé dessus garde un contraste homogène (mesuré : 6,1 à 8,2:1 pour
    // `--mantine-color-text`, 5,0 à 6,7:1 pour `dimmed`).
    dark: {
      // Voir la note du bloc clair : même défaut, jamais corrigé côté sombre.
      // Défaut Mantine `dark-2` #828282 = 4,04:1 sur la page et 3,53:1 sur une
      // carte (< AA) — et c'était 84 % de tous les défauts mesurés, parce que
      // `dimmed` porte TOUT le texte secondaire (libellés, unités, légendes).
      // gradilisGray[3] #B7B6B6 = 7,67:1 sur la page, 6,71:1 sur carte.
      // ⚠️ gradilisGray[4] passerait tout juste (5,15 / 4,50) — écart trop
      // mince pour absorber un fond légèrement plus clair. Ne pas « affiner ».
      '--mantine-color-dimmed': gradilisGray[3],
      // Liens. Défaut Mantine en sombre = `primary-4`, soit ampOlive[4] pour le
      // magasin → 4,37:1 sur carte, sous les 4,5 requis. Échec de PEU mais
      // parfaitement systématique (chaque lien de l'app). brand[3] = 5,85:1.
      '--mantine-color-anchor': brand[3],
      // Placeholder (D21) : défaut Mantine `dark-3` #696969 = 2,47:1 sur le fond d'un champ
      // (`dark-6` #2e2e2e). gradilisGray[4] y vaudrait 4,50 tout juste — même refus que pour
      // `dimmed` ci-dessus : pas de seuil rasé. #9c9a9a (entre gris 3 et 4, même teinte) =
      // 4,85:1 sur le champ, 5,55 sur la page, et reste en retrait de la valeur saisie (#c9c9c9).
      '--mantine-color-placeholder': '#9c9a9a',
      '--gradilis-title': brand[3], // 6,69:1 page / 5,85:1 carte
      '--gradilis-bg-subtle': '#363636', // 1,28:1 (était 1,03 — invisible)
      '--gradilis-bg-brand': '#33322d', // olive 16 %  · 1,21:1
      '--gradilis-bg-danger': '#402e29', // terracotta 16 % · 1,21:1
      '--gradilis-bg-warning': '#4f3f25', // ambre 21 %  · 1,53:1
      '--gradilis-bg-success': '#2d3e30', // vert 16 %   · 1,36:1
      '--gradilis-bg-info': '#333435', // ardoise 16 % · 1,24:1
      '--gradilis-border': '#3e3e3e', // 1,45:1 (aligné sur Mantine dark-4)
      '--gradilis-border-muted': '#313131', // 1,19:1
      // Était gradilisGray[6] → 2,29:1, sous le seuil 3:1 des éléments non
      // textuels porteurs de sens (WCAG 1.4.11). gradilisGray[4] = 5,15:1.
      '--gradilis-icon-muted': gradilisGray[4],
      '--gradilis-focus': brand[3], // olive 6,69:1 / vert 7,33:1 sur la page (audit magasin H-CO5/H-CO13)
      ...extras.dark,
    },
  });
}

/* -------------------------------------------------------------------------- */
/* Compat transitoire — thème pépinière prêt à l'emploi.                       */
/* Les tokens de marque pépinière vivent encore dans le socle (tokens/         */
/* pepiniere.ts) ; ils seront relocalisés dans l'app pépinière à l'Étape 4,    */
/* où l'app appellera elle-même createGradilisTheme(sesTokens).                */
/* -------------------------------------------------------------------------- */
import { pepiniereTokens } from './tokens/pepiniere.js';

/** @deprecated Transitoire — l'app pépinière fabriquera son thème via `createGradilisTheme`. */
export const gradilisTheme = createGradilisTheme(pepiniereTokens);
/** @deprecated Transitoire — l'app pépinière fabriquera ses cssVars via `makeCssVars`. */
export const gradilisCssVars = makeCssVars(pepiniereTokens);

// Ré-exports pour compat des imports directs (le tree-shaking ignore l'inutilisé).
export { gradilisGreen, gradilisLime, gradilisBrown };
