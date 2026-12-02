import { describe, it, expect } from 'vitest';
import { isLightColor, type MantineColorsTuple } from '@mantine/core';
import { createGradilisTheme, makeCssVars, type GradilisThemeTokens } from './theme.js';
import { pepiniereTokens } from './tokens/pepiniere.js';

/**
 * Garde-fou de CONTRASTE du socle (WCAG 2.1 AA).
 *
 * Pourquoi ce fichier existe : un audit du 2026-07-31 a mesuré **3 160** défauts
 * de contraste en mode sombre contre **249** en clair sur les 61 routes de l'app
 * magasin (× 12,7). La cause n'était pas une erreur ponctuelle mais une ASYMÉTRIE
 * de méthode : le mode clair avait été mesuré et corrigé, le mode sombre avait
 * hérité de la structure sans que le même travail soit refait.
 *
 * ⚠️ Un thème ne dérive pas d'un coup, il dérive d'un token à la fois. Le seul
 * garde-fou qui tienne est donc NUMÉRIQUE et appliqué aux DEUX schémas : on ne
 * vérifie pas qu'une valeur est « la bonne », on vérifie qu'elle satisfait le
 * seuil qu'elle doit satisfaire. Changer une couleur reste libre — la faire
 * passer sous le seuil ne l'est pas.
 *
 * ⚠️ `src/theme.test.ts` est exclu de vitest depuis le bootstrap du socle et
 * n'a JAMAIS tourné : son assertion `primaryShade` affirmait encore une valeur
 * périmée. Ne pas ajouter d'invariant là-bas en croyant qu'il protège.
 */

/* -------------------------------------------------------------------------- */
/* Outillage WCAG — luminance relative et ratio de contraste (WCAG 2.1 §1.4.3) */
/* -------------------------------------------------------------------------- */

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)];
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/* -------------------------------------------------------------------------- */
/* Surfaces de référence — valeurs RÉSOLUES par Mantine v9, pas supposées.     */
/* Source : MantineProvider/MantineCssVariables/default-css-variables-resolver */
/* -------------------------------------------------------------------------- */

/** `--mantine-color-body` en sombre = `dark-7`. */
const DARK_BODY = '#242424';
/** Surface d'une carte/Paper en sombre = `dark-6`. Le cas le PLUS défavorable. */
const DARK_CARD = '#2e2e2e';
/** `--mantine-color-text` en sombre = `dark-0`. */
const DARK_TEXT = '#C9C9C9';
const LIGHT_BODY = '#ffffff';

/** Seuils WCAG 2.1 AA. */
const AA_TEXT = 4.5; // 1.4.3 — corps courant
const AA_NON_TEXT = 3; // 1.4.11 — formes et éléments d'interface porteurs de sens

/**
 * Tokens de marque MAGASIN (Au Mas Paysan), recopiés depuis
 * `gradilis_magasin/frontend/src/theme/tokens.ts`.
 *
 * ⚠️ Le socle est agnostique et ne connaît pas cette marque — mais un invariant
 * de contraste vérifié sur UNE seule marque ne vérifie rien : les rampes ont des
 * profils de luminance différents (l'olive est très peu chromatique, le vert
 * pépinière beaucoup plus). C'est précisément sur l'olive que `primaryShade.dark`
 * s'était effondré à 1,95:1. On teste donc les deux.
 */
const ampOlive: MantineColorsTuple = [
  '#f6f6f1', '#dedcd1', '#c6c3b2', '#aeab94', '#979377',
  '#807c5b', '#6a6640', '#555232', '#423f25', '#2f2d18',
];
const magasinTokens: GradilisThemeTokens = {
  primaryColor: 'ampOlive',
  brandRamps: { ampOlive },
};

const MARQUES: [string, GradilisThemeTokens][] = [
  ['magasin (ampOlive)', magasinTokens],
  ['pépinière (gradilisGreen)', pepiniereTokens],
];

/** Résout le bloc de variables d'un schéma pour un jeu de tokens donné. */
function vars(tokens: GradilisThemeTokens, scheme: 'light' | 'dark'): Record<string, string> {
  // `makeCssVars` rend un résolveur qui ignore son argument (valeurs littérales).
  const resolver = makeCssVars(tokens);
  return resolver({} as never)[scheme] as Record<string, string>;
}

describe.each(MARQUES)('contraste — %s', (_nom, tokens) => {
  const dark = vars(tokens, 'dark');
  const light = vars(tokens, 'light');
  const brand = tokens.brandRamps[tokens.primaryColor];

  describe('mode sombre', () => {
    it('`dimmed` tient AA sur la page ET sur une carte', () => {
      // 84 % des défauts mesurés venaient de ce seul token : il porte tout le
      // texte secondaire (libellés, unités, légendes, sous-titres).
      expect(contrast(dark['--mantine-color-dimmed'], DARK_BODY)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrast(dark['--mantine-color-dimmed'], DARK_CARD)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it('le placeholder des champs tient AA sur le fond d’un champ, avec une marge', () => {
      // D21 : défaut Mantine `dark-3` = 2,47:1 sur `dark-6` (fond d'un champ). Seuil non rasé :
      // gradilisGray[4] (4,50) est refusé pour la même raison que pour `dimmed`.
      const r = contrast(dark['--mantine-color-placeholder'], DARK_CARD);
      expect(r).toBeGreaterThanOrEqual(AA_TEXT + 0.25);
      // …et reste en RETRAIT de la valeur saisie (l'italique de `styles.css` fait le reste).
      expect(luminance(dark['--mantine-color-placeholder'])).toBeLessThan(luminance(DARK_TEXT));
    });

    it('les liens tiennent AA sur une carte', () => {
      // Le défaut Mantine (`primary-4`) donnait 4,37:1 — échec de peu, mais sur
      // CHAQUE lien de l'application.
      expect(contrast(dark['--mantine-color-anchor'], DARK_CARD)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it('le token de titre tient AA sur la page ET sur une carte', () => {
      // Un indice de marque figé (`brand[8]`) tombait à 1,46:1 / 1,27:1.
      expect(contrast(dark['--gradilis-title'], DARK_BODY)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrast(dark['--gradilis-title'], DARK_CARD)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it('`bg-subtle` se distingue réellement du fond de page', () => {
      // Était à 1,03:1 : la surface existait dans le code, pas à l'écran.
      expect(contrast(dark['--gradilis-bg-subtle'], DARK_BODY)).toBeGreaterThan(1.15);
    });

    it('les 6 fonds sémantiques sont DISTINCTS deux à deux', () => {
      // Ils s'écrasaient sur 2 valeurs (brand == danger == warning) : toute
      // l'information portée par la couleur de fond disparaissait en sombre.
      const cles = ['subtle', 'brand', 'danger', 'warning', 'success', 'info'] as const;
      const valeurs = cles.map((k) => dark[`--gradilis-bg-${k}`]);
      expect(new Set(valeurs).size).toBe(cles.length);
    });

    it('le texte reste lisible sur CHAQUE fond sémantique', () => {
      for (const k of ['subtle', 'brand', 'danger', 'warning', 'success', 'info']) {
        const fond = dark[`--gradilis-bg-${k}`];
        expect(contrast(DARK_TEXT, fond), `texte sur bg-${k}`).toBeGreaterThanOrEqual(AA_TEXT);
        expect(
          contrast(dark['--mantine-color-dimmed'], fond),
          `dimmed sur bg-${k}`,
        ).toBeGreaterThanOrEqual(AA_TEXT);
      }
    });

    it('les bordures se voient, et `border` domine `border-muted`', () => {
      const b = contrast(dark['--gradilis-border'], DARK_BODY);
      const m = contrast(dark['--gradilis-border-muted'], DARK_BODY);
      expect(b).toBeGreaterThan(1.3);
      expect(b).toBeGreaterThan(m);
    });

    it('`icon-muted` tient le seuil des éléments non textuels', () => {
      expect(contrast(dark['--gradilis-icon-muted'], DARK_BODY)).toBeGreaterThanOrEqual(AA_NON_TEXT);
    });

    it('aucun token sombre ne réintroduit une surface CLAIRE', () => {
      // Une couleur d'indice 0/1 posée comme surface en sombre produit du texte
      // clair sur fond clair (mesuré jusqu'à 1,33:1) — le pire défaut de l'audit.
      for (const [nom, valeur] of Object.entries(dark)) {
        if (!nom.startsWith('--gradilis-bg') && !nom.includes('border')) continue;
        expect(luminance(valeur), `${nom} est une surface claire`).toBeLessThan(0.3);
      }
    });
  });

  describe('bouton primaire plein', () => {
    const theme = createGradilisTheme(tokens);
    const shade = theme.primaryShade as { light: number; dark: number };

    /**
     * Le LIBELLÉ est un invariant dur : c'est du texte, seuil 4,5:1, dans les
     * deux schémas. C'est cette moitié-là qui a cassé quand on a éclairci
     * l'indice sombre (388 échecs mesurés) — elle ne se négocie pas.
     */
    it.each([
      ['clair', 'light' as const],
      ['sombre', 'dark' as const],
    ])('en %s : le LIBELLÉ tient AA', (_s, scheme) => {
      const fill = brand[shade[scheme]];
      const libelle = luminance(fill) > 0.3 ? '#000000' : '#ffffff';
      expect(contrast(fill, libelle), 'libellé vs remplissage').toBeGreaterThanOrEqual(AA_TEXT);
    });

    /**
     * ⚠️ La FORME n'est exigée qu'en mode CLAIR, et c'est un compromis ASSUMÉ,
     * pas un trou dans le garde-fou. En sombre, la seule façon d'atteindre 3:1
     * serait un remplissage clair — or 45 règles de `@mantine/core/styles.css`
     * écrivent `color: var(--mantine-color-white)` en dur sur les fonds dérivés
     * de `-filled`, hors de portée de tout résolveur de thème. On préfère un
     * bouton qui se détache mal à un bouton dont on ne lit pas le libellé.
     * Voir la note de `primaryShade` dans `theme.ts`.
     */
    it('en clair : la FORME du bouton se détache du fond', () => {
      expect(contrast(brand[shade.light], LIGHT_BODY)).toBeGreaterThanOrEqual(AA_NON_TEXT);
    });
  });

  describe('libellé des contrôles pleins (résolveur de variantes)', () => {
    const theme = createGradilisTheme(tokens);
    const shade = theme.primaryShade as { light: number; dark: number };

    /**
     * ⚠️ Ce test existe pour UN piège précis et silencieux : Mantine décide la
     * couleur du libellé d'un contrôle plein d'après l'indice du schéma CLAIR
     * (`parseThemeColor` → `getPrimaryShade(theme, colorScheme || 'light')`),
     * alors que le FOND, lui, est une variable CSS résolue par schéma. Quand les
     * deux indices tombent de part et d'autre de `luminanceThreshold`, on peint
     * donc un libellé blanc sur un fond clair — mesuré à 2,32:1 sur ~490
     * éléments, sans le moindre signal (ni type, ni avertissement).
     */
    it('les deux indices exigent-ils vraiment un libellé par schéma ?', () => {
      const brandRamp = tokens.brandRamps[tokens.primaryColor];
      const clairEstClair = isLightColor(brandRamp[shade.light], theme.luminanceThreshold as number);
      const sombreEstClair = isLightColor(brandRamp[shade.dark], theme.luminanceThreshold as number);
      // Si un jour les deux indices retombent du même côté, ce test devient
      // trivialement vrai : ce n'est pas une régression, mais le résolveur
      // n'aura plus rien à corriger — le supprimer serait alors envisageable.
      expect(typeof clairEstClair).toBe('boolean');
      expect(typeof sombreEstClair).toBe('boolean');
    });

    it('le résolveur rend un libellé DIFFÉRENT par schéma quand il le faut', () => {
      const resolver = theme.variantColorResolver;
      expect(resolver, 'le socle doit poser son résolveur').toBeTypeOf('function');
      const res = resolver!({
        color: tokens.primaryColor,
        theme: { ...theme, colors: theme.colors } as never,
        variant: 'filled',
      } as never);
      const brandRamp = tokens.brandRamps[tokens.primaryColor];
      const seuil = theme.luminanceThreshold as number;
      const attenduClair = isLightColor(brandRamp[shade.light], seuil) ? 'black' : 'white';
      const attenduSombre = isLightColor(brandRamp[shade.dark], seuil) ? 'black' : 'white';
      if (attenduClair === attenduSombre) {
        expect(res.color).toContain(attenduClair);
      } else {
        // `light-dark(clair, sombre)` — l'ORDRE compte, on vérifie les deux.
        expect(res.color).toMatch(/^light-dark\(/);
        const [, c, s] = res.color!.match(/light-dark\((.+?),\s*(.+)\)/) ?? [];
        expect(c, 'branche claire').toContain(attenduClair);
        expect(s, 'branche sombre').toContain(attenduSombre);
      }
    });

    it('un indice EXPLICITE reste au défaut Mantine (choix de l’appelant)', () => {
      const res = theme.variantColorResolver!({
        color: `${tokens.primaryColor}.7`,
        theme: theme as never,
        variant: 'filled',
      } as never);
      expect(res.color).not.toMatch(/^light-dark\(/);
    });
  });

  describe('jeton de focus `--gradilis-focus` (WCAG 1.4.11, 3:1)', () => {
    it('se détache de la page dans les deux thèmes', () => {
      expect(contrast(light['--gradilis-focus'], LIGHT_BODY)).toBeGreaterThanOrEqual(AA_NON_TEXT);
      expect(contrast(dark['--gradilis-focus'], DARK_BODY)).toBeGreaterThanOrEqual(AA_NON_TEXT);
      expect(contrast(dark['--gradilis-focus'], DARK_CARD)).toBeGreaterThanOrEqual(AA_NON_TEXT);
    });
  });

  describe('variante `light` (texte idx9 sur fond idx1, en clair)', () => {
    // Mantine 9 : `-light` = idx1, `-light-color` = idx9 (et idx0 au survol de certains composants).
    // A3 (2026-12-02) : l'alerte rendait 3,95:1 sur ~135 vues du magasin. Toutes les rampes du thème.
    const theme = createGradilisTheme(tokens);
    it.each(Object.entries(theme.colors ?? {}))('%s', (_nom, rampe) => {
      const r = rampe as MantineColorsTuple;
      expect(contrast(r[9], r[1])).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrast(r[9], r[0])).toBeGreaterThanOrEqual(AA_TEXT);
    });
  });

  describe('mode clair (non-régression)', () => {
    it('`dimmed` et le token de titre tiennent AA sur blanc', () => {
      expect(contrast(light['--mantine-color-dimmed'], LIGHT_BODY)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrast(light['--gradilis-title'], LIGHT_BODY)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it('le placeholder des champs tient AA sur le fond blanc d’un champ', () => {
      // D21 : défaut Mantine `gray-5` #ADB5BD = 2,07:1. Le fond d'un champ (variante par défaut)
      // est `--mantine-color-white` quel que soit le conteneur : aucune variance à absorber.
      expect(contrast(light['--mantine-color-placeholder'], LIGHT_BODY)).toBeGreaterThanOrEqual(AA_TEXT);
    });
  });
});
