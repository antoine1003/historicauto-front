/**
 * Taux de TVA appliqué aux montants stockés en TTC sans taux propre : frais de dossier, frais
 * complémentaire, prestations supplémentaires. Décision du propriétaire (2026-11-29) : 20 %.
 * Les lignes d'options, elles, portent leur propre taux (fraction : 0,2 = 20 %).
 */
export const FLAT_VAT_RATE = 0.2;

/** Convertit un montant TTC en HT, pour l'affichage uniquement (le serveur reste la référence). */
export function ttcToHt(ttc: number, vatRate: number): number {
  return ttc / (1 + vatRate);
}
