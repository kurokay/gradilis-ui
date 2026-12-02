/**
 * @gradilis/ui — design system Gradilis, socle AGNOSTIQUE de marque.
 *
 * Thème via factory `createGradilisTheme(tokens)` + `makeCssVars(tokens, extras)`
 * (chaque app injecte ses rampes de marque et polices). Rampes socle : neutre
 * `gradilisGray` + sémantiques `succes/alerte/erreur/info`. Primitives : `Num`,
 * `PageBreadcrumb`, `FittedDataTable`, `notify`, `openConfirm`, hooks tables,
 * `useSaveShortcut`. Subpaths : `/format`, `/canon`, `/spatial`. Règles : DESIGN.md.
 */
/**
 * ⚠️ À TENIR À JOUR avec le `package.json` — `npm version` ne touche PAS ce
 * fichier. Elle était restée à `'0.4.0'` jusqu'à la `0.6.4`, soit deux versions
 * de retard, sans que rien ne le signale ; un consommateur qui journalise la
 * version pour diagnostiquer se serait fait envoyer sur la mauvaise piste.
 * Défendu depuis par `src/version.test.ts` (y lire pourquoi ce n'est pas un
 * `import` du `package.json` : `rootDir: "src"` casserait l'émission).
 */
export const GRADILIS_UI_VERSION = '0.9.12';

// Thème : factory agnostique (API cible).
export {
  createGradilisTheme,
  makeCssVars,
  type GradilisThemeTokens,
  type CssVarsExtras,
} from './theme.js';

// Rampes SOCLE (partagées par toutes les marques).
export {
  gradilisGray,
  semSuccess,
  semWarning,
  semError,
  semInfo,
} from './colors.js';

// Format FR — aussi disponible via le subpath `@gradilis/ui/format`. Ré-exporté
// ici pour les consommateurs qui importent le formatage depuis le barrel (magasin).
export {
  PLACEHOLDER,
  formatDate,
  formatDateTime,
  formatNumber,
  formatInteger,
  formatEUR,
  formatEURArrondi,
  formatPrixUnitaire,
  formatQuantite,
  formatQuantiteLibre,
  formatPourcent,
  dataTableFr,
  dataTableFrPagination,
  dataTableTextesFR,
  setupLocale,
} from './format/index.js';

// Compat transitoire — thème pépinière prêt à l'emploi + rampes de marque.
// Relocalisés dans l'app pépinière à l'Étape 4 (cf. tokens/pepiniere.ts).
export {
  gradilisTheme,
  gradilisCssVars,
  gradilisGreen,
  gradilisLime,
  gradilisBrown,
} from './theme.js';

// Primitives vendorées du magasin (DM-7) — conventions playbook §4.
export {
  Num,
  configureNum,
  regimeLabel,
  assertRegimeOnMoney,
  looksLikeMoney,
  MONEY_MARKER,
  type MoneyRegime,
  type RegimeLabelForm,
  type NumConfig,
  type NumProps,
} from './components/Num.js';
export { PageBreadcrumb, type Crumb } from './components/PageBreadcrumb.js';
export { FittedDataTable } from './components/FittedDataTable.js';
// Composants d'état d'écran — les 4 états obligatoires (DESIGN.md §5).
export { EmptyState, type EmptyStateProps } from './components/EmptyState.js';
export { ErrorState, type ErrorStateProps } from './components/ErrorState.js';
export { StatusScreen, type StatusScreenProps } from './components/StatusScreen.js';
export { PageSkeleton, type PageSkeletonProps } from './components/PageSkeleton.js';
export {
  notify,
  resetNotifyDedup,
  errorMessage,
  NOTIFICATIONS_PROVIDER_PROPS,
  configureNotify,
  getNotifyColors,
  type NotifyOptions,
  type NotifyColors,
} from './lib/notify.js';
export { openConfirm } from './lib/confirmModal.js';
// Libellés du socle — point d'injection (dé-brandification étape 1).
// ⚠️ OPT-IN : sans provider, les primitives rendent les chaînes FR historiques
// à l'identique. C'est ce qui garantit que Pépinière ne bouge pas d'un pixel.
export {
  GradilisLabelsProvider,
  useGradilisLabels,
  DEFAULT_LABELS,
  type GradilisLabels,
  type GradilisLabelsOverride,
} from './lib/labels.js';
export { useTablePrefs } from './hooks/useTablePrefs.js';
export { useTableAutoFit, type TableAutoFit, type RevalidateKey } from './hooks/useTableAutoFit.js';
export { useAutoPageSize, computeAutoFit } from './hooks/useAutoPageSize.js';
export { useSaveShortcut } from './hooks/useSaveShortcut.js';
