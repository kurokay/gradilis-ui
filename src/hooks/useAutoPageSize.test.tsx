/**
 * `useAutoPageSize` — la mesure ne passe `ready` que sur des valeurs DIGNES DE CONFIANCE.
 *
 * Défaut couvert (backport de l'app de référence) : au premier rendu d'une liste serveur,
 * la taille était calculée sur des replis (pied de pagination absent, hauteur de ligne de
 * repli) et exposée `ready` ; `per_page` suivait chaque correction (5 → 8 → 12), soit une
 * requête serveur par étape. Retirer la garde `!chromeRef.current || reportedRowHRef.current
 * === null` fait rougir les deux premiers cas (vu rouge par mutation).
 */
import { act, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAutoPageSize } from './useAutoPageSize.js';

type Result = ReturnType<typeof useAutoPageSize>;

/** Hauteurs simulées (jsdom ne fait aucune mise en page : tout `offsetHeight` vaut 0). */
function heightOf(el: HTMLElement, rowH: number): number {
  if (el.tagName === 'THEAD') return 40;
  if (el.tagName === 'TR') return rowH;
  if (el.classList.contains('mantine-datatable-pagination')) return 50;
  return 0;
}

let rowH = 44;
const ORIGINAL_OFFSET_HEIGHT = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');

beforeEach(() => {
  rowH = 44;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top: 100, left: 0, right: 800, bottom: 500, width: 800, height: 400, x: 0, y: 100,
    toJSON: () => ({}),
  } as DOMRect);
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return heightOf(this, rowH);
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  // Rend à jsdom son accesseur d'origine.
  if (ORIGINAL_OFFSET_HEIGHT) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', ORIGINAL_OFFSET_HEIGHT);
  else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetHeight;
});

function Harness({ thead, footer, rows, out }: { thead: boolean; footer: boolean; rows: number; out: { r?: Result } }) {
  const r = useAutoPageSize();
  out.r = r;
  return (
    <div ref={r.ref}>
      <div className="mantine-datatable">
        <table>
          {thead && <thead><tr><th>h</th></tr></thead>}
          <tbody>
            {Array.from({ length: rows }, (_, i) => <tr key={i}><td>{i}</td></tr>)}
          </tbody>
        </table>
      </div>
      {footer && <div className="mantine-datatable-pagination">pied</div>}
    </div>
  );
}

describe('useAutoPageSize — `ready` seulement sur mesure réelle', () => {
  it('ne passe pas `ready` tant que le pied de pagination n’existe pas (replis)', () => {
    const out: { r?: Result } = {};
    render(<Harness thead footer={false} rows={3} out={out} />);
    expect(out.r?.ready).toBe(false);
  });

  it('ne passe pas `ready` tant qu’aucune VRAIE ligne n’a donné sa hauteur', () => {
    rowH = 2; // ligne placeholder de chargement : non plausible
    const out: { r?: Result } = {};
    render(<Harness thead footer rows={1} out={out} />);
    expect(out.r?.ready).toBe(false);
  });

  it('passe `ready` une fois en-tête, pied et vraie ligne mesurés', () => {
    const out: { r?: Result } = {};
    render(<Harness thead footer rows={3} out={out} />);
    expect(out.r?.ready).toBe(true);
    expect(out.r?.size).toBeGreaterThanOrEqual(5);
  });
});

/**
 * Cycle A→B→A à géométrie INCHANGÉE (Gradilis Magasin `/deliveries`, 2026-11-07) : en
 * `table-layout: auto`, la hauteur de la 1ʳᵉ ligne dépend du NOMBRE de lignes rendues (une colonne
 * qui s'élargit fait passer un nom à la ligne) — mesuré 43 px à 10 lignes, 57 px à 13. La taille
 * n'avait alors aucun point fixe (13 → 9 → 13 → 9…) et la page finissait en « Maximum update
 * depth exceeded ». Ici : 57 px dès 13 lignes rendues, 43 px en dessous.
 */
function CyclingHarness({ out, short = false }: { out: { sizes: number[] }; short?: boolean }) {
  const r = useAutoPageSize();
  const rows = r.size || 3;
  // `short` : AUTRES données (recherche effacée…), lignes basses quel que soit leur nombre.
  rowH = short ? 43 : rows >= 13 ? 57 : 43;
  if (r.size && out.sizes[out.sizes.length - 1] !== r.size) out.sizes.push(r.size);
  return (
    <div ref={r.ref}>
      <div className="mantine-datatable">
        <table>
          <thead><tr><th>h</th></tr></thead>
          <tbody>{Array.from({ length: rows }, (_, i) => <tr key={i}><td>{short ? `court ${i}` : `long ${i}`}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="mantine-datatable-pagination">pied</div>
    </div>
  );
}

/** Le chemin RÉEL de l'app : l'appelant persiste `onRowHeight` et le repasse en repli
 * (`useTableAutoFit`) — c'est ce retour qui relançait la mesure dans le même commit. */
function PersistingHarness({ out }: { out: { sizes: number[] } }) {
  const [persisted, setPersisted] = useState(44);
  const r = useAutoPageSize({ rowHeightFallback: persisted, onRowHeight: setPersisted });
  const rows = r.size || 3;
  rowH = rows >= 13 ? 57 : 43;
  if (r.size && out.sizes[out.sizes.length - 1] !== r.size) out.sizes.push(r.size);
  return (
    <div ref={r.ref}>
      <div className="mantine-datatable">
        <table>
          <thead><tr><th>h</th></tr></thead>
          <tbody>{Array.from({ length: rows }, (_, i) => <tr key={i}><td>{i}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="mantine-datatable-pagination">pied</div>
    </div>
  );
}

const INNER_HEIGHT = Object.getOwnPropertyDescriptor(window, 'innerHeight');
const restoreInnerHeight = () => {
  if (INNER_HEIGHT) Object.defineProperty(window, 'innerHeight', INNER_HEIGHT);
};

describe('useAutoPageSize — pas de cycle quand la hauteur de ligne dépend du nombre de lignes', () => {
  it('se stabilise sur la plus PETITE des deux tailles (jamais de débordement) et n’oscille plus', () => {
    vi.useFakeTimers();
    try {
      const out = { sizes: [] as number[] };
      render(<CyclingHarness out={out} />);
      // Le navigateur re-mesure à chaque changement de taille du wrapper (ResizeObserver) ;
      // jsdom n'en a pas : on rejoue les déclencheurs par `resize` + fin de débounce.
      for (let i = 0; i < 8; i += 1) {
        act(() => { window.dispatchEvent(new Event('resize')); });
        act(() => { vi.advanceTimersByTime(200); });
      }
      expect(out.sizes.slice(0, 2)).toEqual([13, 9]); // le cycle s'amorce…
      expect(out.sizes).toEqual([13, 9]);             // …et s'arrête sur 9
    } finally {
      vi.useRealTimers();
    }
  });

  it('chemin réel (repli persisté via onRowHeight) : aucune cascade synchrone, la taille se stabilise', () => {
    vi.useFakeTimers();
    try {
      const out = { sizes: [] as number[] };
      expect(() => render(<PersistingHarness out={out} />)).not.toThrow();
      for (let i = 0; i < 6; i += 1) {
        act(() => { window.dispatchEvent(new Event('resize')); });
        act(() => { vi.advanceTimersByTime(200); });
      }
      expect(out.sizes.length).toBeLessThanOrEqual(2);
      expect(out.sizes[out.sizes.length - 1]).toBe(9);
    } finally {
      vi.useRealTimers();
    }
  });

  it('AUTRES données (1ʳᵉ ligne différente) : une taille déjà vue peut de nouveau REMONTER', () => {
    vi.useFakeTimers();
    try {
      const out = { sizes: [] as number[] };
      const { rerender } = render(<CyclingHarness out={out} />);
      for (let i = 0; i < 4; i += 1) {
        act(() => { window.dispatchEvent(new Event('resize')); });
        act(() => { vi.advanceTimersByTime(200); });
      }
      expect(out.sizes[out.sizes.length - 1]).toBe(9);
      // Recherche effacée : lignes courtes (43 px), 1ʳᵉ ligne différente ⇒ 13 doit revenir.
      rerender(<CyclingHarness out={out} short />);
      for (let i = 0; i < 2; i += 1) {
        act(() => { window.dispatchEvent(new Event('resize')); });
        act(() => { vi.advanceTimersByTime(200); });
      }
      expect(out.sizes[out.sizes.length - 1]).toBe(13);
    } finally {
      vi.useRealTimers();
    }
  });

  it('fenêtre réduite PUIS ré-agrandie : la taille d’origine REVIENT (le suivi est remis à zéro à chaque géométrie)', () => {
    vi.useFakeTimers();
    const h = window.innerHeight;
    const resizeTo = (px: number) => {
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: px });
      act(() => { window.dispatchEvent(new Event('resize')); });
      act(() => { vi.advanceTimersByTime(200); });
    };
    try {
      const out: { r?: Result } = {};
      render(<Harness thead footer rows={3} out={out} />); // hauteur de ligne CONSTANTE (44 px)
      const initial = out.r!.size;
      resizeTo(500);
      expect(out.r!.size).toBeLessThan(initial);
      // Sans remise à zéro, `initial` (déjà vue) revenant EN MONTANT serait prise pour un cycle.
      resizeTo(h);
      expect(out.r!.size).toBe(initial);
    } finally {
      restoreInnerHeight();
      vi.useRealTimers();
    }
  });
});
