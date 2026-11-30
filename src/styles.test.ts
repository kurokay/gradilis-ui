/**
 * Feuille GLOBALE `@gradilis/ui/styles.css` (≥ 0.9.10) : ce qu'une variable CSS ne peut pas dire.
 *
 * D21 (critique magasin du 2026-11-30) — le placeholder des champs est relevé à ~4,5:1
 * (`--mantine-color-placeholder`, `contrast.test.ts`) ; c'est l'ITALIQUE, posé ici, qui le distingue
 * d'une valeur saisie. Ce banc tient les DEUX moitiés de la livraison : la règle dans la feuille, et
 * la feuille réellement PUBLIÉE (`files`, `exports`) et non élaguée par le bundler (`sideEffects`) —
 * avec `sideEffects: false`, un `import '@gradilis/ui/styles.css'` peut disparaître du build de l'app
 * sans un mot.
 * ⚠️ jsdom ne calcule pas `::placeholder` : l'italique se constate au navigateur (recette).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '..');
const css = readFileSync(resolve(ROOT, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
  files: string[]; exports: Record<string, unknown>; sideEffects: boolean | string[];
};

/** Déclarations de la règle dont la liste de sélecteurs contient `selector`. */
function declarationsFor(selector: string): string {
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (m[1].split(',').map((s) => s.trim()).includes(selector)) return m[2];
  }
  return '';
}

describe('styles.css — placeholder en italique (D21)', () => {
  it.each(['input::placeholder', 'textarea::placeholder', '.mantine-InputPlaceholder-placeholder'])(
    '%s est en italique',
    (selector) => {
      expect(declarationsFor(selector)).toMatch(/font-style:\s*italic/);
    },
  );
});

describe('styles.css — publiée et jamais élaguée', () => {
  it('fait partie du paquet et a son export', () => {
    expect(pkg.files).toContain('styles.css');
    expect(pkg.exports['./styles.css']).toBe('./styles.css');
  });
  it('n’est pas déclarée sans effet de bord (sinon le bundler peut retirer son import)', () => {
    expect(Array.isArray(pkg.sideEffects) && pkg.sideEffects.includes('*.css')).toBe(true);
  });
});
