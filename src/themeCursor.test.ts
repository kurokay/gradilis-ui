import { describe, it, expect } from 'vitest';
import { createGradilisTheme } from './theme.js';
import { pepiniereTokens } from './tokens/pepiniere.js';

/**
 * La main au survol de ce qui se clique (v0.9.8, 2026-11-28).
 *
 * Depuis Mantine 9.8.1, le CSS de `Button`, `ActionIcon`, `Anchor`, `UnstyledButton`,
 * `SegmentedControl`… ne porte plus `cursor: pointer` : il lit `var(--mantine-cursor-type)`,
 * que le thème par défaut règle sur `'default'`. Si le socle ne dit pas `'pointer'`, une app
 * qui monte en 9.8 voit tous ses boutons et liens passer à la flèche — sans qu'aucun banc de
 * composant ne le voie, jsdom n'appliquant aucun CSS. D'où cet invariant, posé à la source.
 *
 * ⚠️ Ce fichier existe parce que `src/theme.test.ts` est EXCLU de vitest
 * (`vitest.config.ts`) : une assertion ajoutée là-bas ne tourne jamais.
 */
describe('thème du socle — curseur des éléments cliquables', () => {
  it('createGradilisTheme règle la main', () => {
    expect(createGradilisTheme(pepiniereTokens).cursorType).toBe('pointer');
  });
});
