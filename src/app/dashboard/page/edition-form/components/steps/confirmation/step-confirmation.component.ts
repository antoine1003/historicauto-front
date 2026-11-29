import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { EditionFormStateService } from '@app/dashboard/services/edition-form-state.service';
import { ConfirmationChecklistState } from '@app/dashboard/models/edition-form.models';

interface ChecklistItem {
  key: keyof ConfirmationChecklistState;
  text: string;
  /** Affiche le lien vers les CGV de l'édition à la suite du texte. */
  cgvLink?: boolean;
}

@Component({
  selector: 'app-step-confirmation',
  standalone: true,
  imports: [FormsModule, DatePipe, ButtonModule, CheckboxModule, InputTextModule, MessageModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './step-confirmation.component.html',
})
export class StepConfirmationComponent {
  protected readonly formState = inject(EditionFormStateService);
  protected readonly today = new Date();

  protected readonly checklistItems: ChecklistItem[] = [
    { key: 'acceptedGeneralTerms', text: "Je déclare avoir pris connaissance des conditions générales de vente et de participation et j'en accepte sans réserve toutes les clauses.", cgvLink: true },
    { key: 'acknowledgedQuoteAndPricing', text: "J'ai pris connaissance de toutes les options commandées et des tarifs associés et modalités de paiement." },
    { key: 'noSublease', text: "Céder, même à titre gracieux, sous-louer, de quelque manière que ce soit l'emplacement est interdit et je l’accepte sans réserve." },
    { key: 'noStandSharing', text: "Je m'engage à ne pas mutualiser mon stand avec une autre entité et à ne pas promouvoir un tiers sans autorisation écrite de l’organisateur." },
    { key: 'cleanupCommitment', text: "Je m’engage à restituer l’espace loué dans son état initial libre de tous détritus, saletés, éléments collants, tâches, ..." },
    { key: 'respectLayout', text: "Je m'engage à respecter les alignements d'implantation et l’emplacement qui m’est attribué." },
    { key: 'readAndApproved', text: 'Lu et approuvé.' },
  ];

  protected readonly allChecked = computed(() => {
    const checklist = this.formState.registration()?.confirmation.checklist;
    return checklist ? Object.values(checklist).every(Boolean) : false;
  });

  protected readonly quoteDocument = computed(() =>
    this.formState.registration()?.documents.find((doc) => doc.kind === 'quote') ?? null,
  );

  /**
   * Inscription confirmée sans passer par cette étape : HA a enregistré un devis signé hors ligne
   * (DocumentActionController::markSigned côté back), donc ni check-list ni signataire.
   */
  protected readonly signedOffline = computed(() => {
    const reg = this.formState.registration();
    return (
      !!reg &&
      reg.confirmation.confirmedAt !== null &&
      !reg.confirmation.signatoryName &&
      reg.documents.some((doc) => doc.kind === 'quote' && doc.signatureStatus === 'signed')
    );
  });

  protected readonly canConfirm = computed(() => {
    const confirmation = this.formState.registration()?.confirmation;
    return Boolean(confirmation) && this.allChecked() && !!confirmation!.signatoryName && !!confirmation!.signatoryRole;
  });

  protected toggleItem(key: keyof ConfirmationChecklistState, checked: boolean): void {
    this.formState.updateConfirmationChecklist({ [key]: checked });
  }

  protected updateSignatoryName(name: string): void {
    const role = this.formState.registration()?.confirmation.signatoryRole ?? '';
    this.formState.updateSignatory(name, role);
  }

  protected updateSignatoryRole(role: string): void {
    const name = this.formState.registration()?.confirmation.signatoryName ?? '';
    this.formState.updateSignatory(name, role);
  }

  protected confirm(): void {
    this.formState.confirmRegistration();
  }
}
