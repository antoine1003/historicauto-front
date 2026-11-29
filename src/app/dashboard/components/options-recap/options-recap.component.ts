import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ttcToHt } from '@app/core/utils/vat.util';
import { OrderSummary, PARTITION_LAYOUT_LABELS, StandLine } from '@app/dashboard/models/edition-form.models';

interface RecapSection {
  groupLabel: string;
  lines: StandLine[];
}

/**
 * Récapitulatif chiffré des options retenues.
 *
 * Composant de présentation pur : il n'injecte aucun service d'état et n'effectue aucun calcul de
 * prix — les lignes et les totaux arrivent déjà calculés par le serveur. C'est ce qui lui permet
 * d'être réutilisé tel quel à l'étape 2 et à l'étape 5.
 */
@Component({
  selector: 'app-options-recap',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './options-recap.component.html',
})
export class OptionsRecapComponent {
  readonly lines = input.required<StandLine[]>();
  readonly totalTtc = input.required<number>();
  readonly totalVat = input.required<number>();
  readonly depositTtc = input.required<number>();
  readonly title = input<string>('Détail de votre commande');
  /**
   * Masque le bloc de totaux (Total du stand / dont TVA / Acompte à verser) tout en gardant le
   * détail ligne à ligne. Utile à l'étape 5, qui affiche déjà son propre récapitulatif financier
   * agrégé (tenant compte remise/frais de dossier/override admin) juste en dessous — cf. revue
   * finale : deux "Acompte" contradictoires sur un même écran sinon.
   */
  readonly showTotals = input<boolean>(true);
  /**
   * Fourni, le bloc de totaux va jusqu'au total de la commande frais compris (frais de dossier,
   * frais de l'édition, remise, prestations) et l'acompte est estimé sur ce total. Absent, il s'arrête
   * au total du stand.
   */
  readonly order = input<OrderSummary | null>(null);

  /**
   * Regroupe les lignes consécutives partageant la même section. Les lignes arrivent déjà
   * ordonnées par section puis par option, donc un simple parcours suffit — inutile de trier.
   */
  protected readonly sections = computed<RecapSection[]>(() => {
    const sections: RecapSection[] = [];

    for (const line of this.lines()) {
      const current = sections[sections.length - 1];
      if (current && current.groupLabel === line.groupLabel) {
        current.lines.push(line);
      } else {
        sections.push({ groupLabel: line.groupLabel, lines: [line] });
      }
    }

    return sections;
  });

  /**
   * Badges d'une ligne. Une surface libre porte déjà le total (base + tranches) : le multiplier par
   * sa quantité (= la surface en m²) donnerait des centaines de badges. Un pack, lui, est compté par pack.
   */
  protected badgeCount(line: StandLine): number {
    return line.surface ? (line.includedBadges ?? 0) : (line.includedBadges ?? 0) * line.quantity;
  }

  /** HT d'une somme TTC, pour l'affichage (le serveur reste la référence). */
  protected ht(ttc: number, vatRate: number): number {
    return ttcToHt(ttc, vatRate);
  }

  protected partitionSummary(line: StandLine): string | null {
    if (line.partition === null) {
      return null;
    }

    const layout = PARTITION_LAYOUT_LABELS[line.partition.layout];
    const segments = line.partition.segments.map((length) => `${length} m`).join(' + ');

    return `${layout} — ${segments}`;
  }
}
