import { ttcToHt } from '@app/core/utils/vat.util';
import { Component, computed, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { AccordionModule } from 'primeng/accordion';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ConfirmationService } from 'primeng/api';
import { Checkbox, CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { FileUpload, FileUploadModule } from 'primeng/fileupload';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { MessageModule } from 'primeng/message';
import { TooltipModule } from 'primeng/tooltip';
import { ValidatableFormStep } from '@app/dashboard/models/validatable-form-step';
import { EditionFormStateService } from '@app/dashboard/services/edition-form-state.service';
import { OptionsRecapComponent } from '@app/dashboard/components/options-recap/options-recap.component';
import {
  OptionGroupBehaviour,
  OptionGroupDefinition,
  CUSTOM_SURFACE_DEFAULT_MIN_SQM,
  CUSTOM_SURFACE_MAX_DIMENSION_M,
  CUSTOM_SURFACE_MAX_SQM,
  OptionInputType,
  PARTITION_LAYOUT_LABELS,
  PARTITION_SEGMENT_COUNTS,
  PartitionDetailForm,
  PartitionLayout,
  STAND_COMMENT_MAX_LENGTH,
  PARTITION_MAX_ATTACHMENTS,
  STRUCTURE_ACCEPTED_MIME_TYPES,
  STRUCTURE_MAX_ATTACHMENTS,
  StructureDetailForm,
  SurfaceDetailForm,
} from '@app/dashboard/models/edition-form.models';
import { safeReturnUrl } from '@app/core/guards/auth.guard';

@Component({
  selector: 'app-step-stand',
  standalone: true,
  imports: [
    FormsModule,
    DecimalPipe,
    ButtonModule,
    AccordionModule,
    RadioButtonModule,
    CheckboxModule,
    InputNumberModule,
    TextareaModule,
    MessageModule,
    TooltipModule,
    FileUploadModule,
    ConfirmDialogModule,
    OptionsRecapComponent,
  ],
  templateUrl: './step-stand.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [ConfirmationService],
})
export class StepStandComponent implements ValidatableFormStep {
  protected readonly formState = inject(EditionFormStateService);
  private readonly confirmationService = inject(ConfirmationService);

  /** Exposés au gabarit pour comparer les valeurs d'enum sans les dupliquer en chaînes. */
  protected readonly OptionInputType = OptionInputType;
  protected readonly OptionGroupBehaviour = OptionGroupBehaviour;
  protected readonly partitionLayouts = Object.values(PartitionLayout);
  protected readonly layoutLabels = PARTITION_LAYOUT_LABELS;
  /** HT d'un prix TTC du catalogue, pour l'affichage. */
  protected ht(ttc: number, vatRate: number): number {
    return ttcToHt(ttc, vatRate);
  }

  protected readonly commentMaxLength = STAND_COMMENT_MAX_LENGTH;

  /** Les erreurs ne s'affichent qu'après une tentative de navigation ou d'envoi. */
  private readonly validationRevealed = signal(false);
  protected readonly showErrors = this.validationRevealed.asReadonly();

  protected readonly surfaceGroup = computed<OptionGroupDefinition | null>(
    () =>
      this.formState.optionGroups().find((group) => group.behaviour === OptionGroupBehaviour.SURFACE) ??
      null,
  );

  protected readonly addonGroups = computed<OptionGroupDefinition[]>(() => {
    const surface = this.surfaceGroup();
    return this.formState.optionGroups().filter((group) => group !== surface);
  });

  /** Panneaux ouverts par défaut, pilotés par `collapsedByDefault` côté admin. */
  protected readonly expandedGroupCodes = computed<string[]>(() =>
    this.addonGroups()
      .filter((group) => !group.collapsedByDefault)
      .map((group) => group.code),
  );

  protected readonly partitionGroup = computed<OptionGroupDefinition | null>(
    () =>
      this.formState
        .optionGroups()
        .find((group) => group.behaviour === OptionGroupBehaviour.PARTITION) ?? null,
  );

  protected readonly partitionSelected = computed<boolean>(() => {
    const group = this.partitionGroup();

    return group !== null && group.options.some((option) => this.isSelected(option.id));
  });

  /** Miroir des règles serveur, pour signaler la saisie incomplète avant l'envoi. */
  protected readonly partitionErrors = computed<string[]>(() => {
    if (!this.partitionSelected()) {
      return [];
    }

    const detail = this.partition();
    if (detail === null) {
      return ['Choisissez une disposition de cloison.'];
    }

    const errors: string[] = [];
    const expected = PARTITION_SEGMENT_COUNTS[detail.layout];

    if (detail.segments.length !== expected) {
      errors.push(
        `La disposition « ${PARTITION_LAYOUT_LABELS[detail.layout]} » attend ${expected} longueur(s).`,
      );
    }
    if (detail.segments.some((length) => !(length > 0))) {
      errors.push('Indiquez une longueur strictement positive pour chaque cloison.');
    }

    return errors;
  });

  protected readonly partitionMaxAttachments = PARTITION_MAX_ATTACHMENTS;
  protected readonly partitionAttachments = computed(
    () => this.formState.registration()?.stand.partitionAttachments ?? [],
  );

  protected readonly structureMaxAttachments = STRUCTURE_MAX_ATTACHMENTS;
  protected readonly structureAcceptedTypes = STRUCTURE_ACCEPTED_MIME_TYPES;

  protected readonly structureGroup = computed<OptionGroupDefinition | null>(
    () =>
      this.formState
        .optionGroups()
        .find((group) => group.behaviour === OptionGroupBehaviour.STRUCTURE) ?? null,
  );

  protected readonly structureSelected = computed<boolean>(() => {
    const group = this.structureGroup();

    return group !== null && group.options.some((option) => this.isSelected(option.id));
  });

  protected readonly structureAttachments = computed(() => this.structure()?.attachments ?? []);

  /** Miroir de la règle d'envoi serveur (RegistrationSubmissionController). */
  protected readonly structureErrors = computed<string[]>(() =>
    this.structureSelected() && this.structureAttachments().length === 0
      ? ['Ajoutez au moins une photo ou un plan de votre barnum / structure.']
      : [],
  );

  protected readonly surfaceMaxSqm = CUSTOM_SURFACE_MAX_SQM;
  protected readonly surfaceMaxDimension = CUSTOM_SURFACE_MAX_DIMENSION_M;

  /** Option « surface libre » retenue, ou `null`. */
  protected readonly customSurface = this.formState.customSurfaceOption;

  protected readonly surfaceMinInput = computed<number>(
    () => (this.customSurface()?.customSurfaceMinSqm ?? CUSTOM_SURFACE_DEFAULT_MIN_SQM) + 1,
  );

  protected readonly surfaceDetail = computed<SurfaceDetailForm | null>(
    () => this.formState.registration()?.stand.surface ?? null,
  );

  /**
   * Aperçu local, même formule que le serveur : `ceil(arrondi2(surface × prix TTC au m²))`, et un
   * badge par tranche complète au-delà du seuil. Absent tant que la saisie est invalide ; le total
   * définitif reste celui calculé à l'enregistrement.
   */
  protected readonly customSurfacePreview = computed<{ priceTtc: number; priceHt: number; badges: number } | null>(
    () => {
      const option = this.customSurface();
      const surface = this.surfaceDetail()?.surfaceSqm ?? null;
      if (option === null || surface === null || this.formState.surfaceErrors().length > 0) {
        return null;
      }

      const min = option.customSurfaceMinSqm ?? CUSTOM_SURFACE_DEFAULT_MIN_SQM;
      const step = option.customSurfaceBadgeStepSqm ?? 36;
      const priceTtc = Math.ceil(Math.round(surface * option.priceTtc * 100) / 100);
      const extraBadges = step > 0 ? Math.max(0, Math.floor((surface - min) / step)) : 0;

      return {
        priceTtc,
        priceHt: priceTtc / (1 + option.vatRate),
        badges: (option.includedBadges ?? 0) + extraBadges,
      };
    },
  );

  protected readonly isValid = computed<boolean>(
    () =>
      this.formState.missingRequiredGroups().length === 0 &&
      this.formState.surfaceErrors().length === 0 &&
      this.partitionErrors().length === 0 &&
      this.structureErrors().length === 0 &&
      !this.formState.catalogLoadFailed(),
  );

  constructor() {
    // Quel que soit l'inputType de la cloison (radio/checkbox/number), la désélection efface
    // toujours le détail, pour ne jamais patcher un détail orphelin.
    effect(() => {
      if (this.partitionGroup() !== null && !this.partitionSelected() && this.partition() !== null) {
        this.formState.setPartitionDetail(null);
      }
    });

    // Cloisons retirées : leurs plans disparaissent de l'état local ; le serveur les supprime au
    // prochain enregistrement du stand. Un simple changement de type de cloison les conserve.
    effect(() => {
      if (this.partitionGroup() !== null && !this.partitionSelected() && this.partitionAttachments().length > 0) {
        this.formState.clearPartitionAttachments();
      }
    });

    // Décocher le barnum (après confirmation) vide l'état local ; le serveur supprime détail et
    // fichiers avec la ligne au prochain autosave.
    effect(() => {
      if (this.structureGroup() !== null && !this.structureSelected() && this.structure() !== null) {
        this.formState.clearStructureDetail();
      }
    });
  }

  protected selectedOptionIdFor(group: OptionGroupDefinition): string | null {
    return group.options.find((option) => this.isSelected(option.id))?.id ?? null;
  }

  protected isSelected(optionId: string): boolean {
    return (this.formState.registration()?.stand.selections[optionId] ?? 0) > 0;
  }

  protected quantityFor(optionId: string): number {
    return this.formState.registration()?.stand.selections[optionId] ?? 0;
  }

  protected partition(): PartitionDetailForm | null {
    return this.formState.registration()?.stand.partition ?? null;
  }

  protected structure(): StructureDetailForm | null {
    return this.formState.registration()?.stand.structure ?? null;
  }

  private hasStructureContent(): boolean {
    const detail = this.structure();

    return detail !== null && (detail.attachments.length > 0 || !!detail.characteristics);
  }

  /** Les fichiers refusés par `accept` n'arrivent jamais à l'envoi : on les signale ici, en français. */
  protected onStructureSelect(event: { files: File[] | FileList; currentFiles: File[] }): void {
    const rejected = Array.from(event.files).filter((file) => !event.currentFiles.includes(file));
    this.formState.reportRejectedStructureFiles(rejected.map((file) => file.name));
  }

  protected onPartitionSelect(event: { files: File[] | FileList; currentFiles: File[] }): void {
    const rejected = Array.from(event.files).filter((file) => !event.currentFiles.includes(file));
    this.formState.reportRejectedPartitionFiles(rejected.map((file) => file.name));
  }

  protected onPartitionUpload(event: { files: File[] }, uploader: FileUpload): void {
    this.formState.uploadPartitionAttachments([...event.files]);
    uploader.clear();
  }

  protected onStructureUpload(event: { files: File[] }, uploader: FileUpload): void {
    this.formState.uploadStructureAttachments([...event.files]);
    uploader.clear();
  }

  protected formatFileSize(bytes: number): string {
    return bytes >= 1024 * 1024
      ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`
      : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  }

  private patchSurface(patch: Partial<SurfaceDetailForm>): void {
    const current = this.surfaceDetail() ?? { lengthM: null, widthM: null, surfaceSqm: null };
    this.formState.setSurfaceDetail({ ...current, ...patch });
  }

  protected setSurfaceSqm(value: number | null): void {
    this.patchSurface({ surfaceSqm: value });
  }

  /** Saisir longueur et largeur déduit la surface ; l'inverse ne touche pas aux dimensions. */
  protected setSurfaceLength(value: number | null): void {
    this.setDimensions({ lengthM: value });
  }

  protected setSurfaceWidth(value: number | null): void {
    this.setDimensions({ widthM: value });
  }

  private setDimensions(patch: { lengthM?: number | null; widthM?: number | null }): void {
    const current = this.surfaceDetail();
    const lengthM = patch.lengthM !== undefined ? patch.lengthM : (current?.lengthM ?? null);
    const widthM = patch.widthM !== undefined ? patch.widthM : (current?.widthM ?? null);
    const derived =
      lengthM !== null && widthM !== null && lengthM > 0 && widthM > 0
        ? Math.ceil(Math.round(lengthM * widthM * 100) / 100)
        : null;

    this.patchSurface({ lengthM, widthM, ...(derived !== null ? { surfaceSqm: derived } : {}) });
  }

  protected segmentAt(index: number): number {
    return this.partition()?.segments[index] ?? 0;
  }

  protected segmentIndexes(): number[] {
    const detail = this.partition();
    if (detail === null) {
      return [];
    }

    return Array.from({ length: PARTITION_SEGMENT_COUNTS[detail.layout] }, (_, index) => index);
  }

  protected selectLayout(layout: PartitionLayout): void {
    const current = this.partition();
    const segments = Array.from(
      { length: PARTITION_SEGMENT_COUNTS[layout] },
      (_, index) => current?.segments[index] ?? 0,
    );

    this.formState.setPartitionDetail({ layout, segments, usageNotes: current?.usageNotes ?? null });
  }

  protected setSegment(index: number, value: number | null): void {
    const current = this.partition();
    if (current === null) {
      return;
    }

    const segments = [...current.segments];
    segments[index] = value ?? 0;
    this.formState.setPartitionDetail({ ...current, segments });
  }

  protected setUsageNotes(notes: string): void {
    const current = this.partition();
    if (current === null) {
      return;
    }

    this.formState.setPartitionDetail({ ...current, usageNotes: notes.trim() || null });
  }

  /**
   * Pose une disposition par défaut la première fois que les Cloisons sont sélectionnées, quel
   * que soit l'inputType (radio/checkbox/number) qui a déclenché la sélection, afin que les
   * champs de longueur apparaissent immédiatement. La désélection est gérée uniformément par
   * l'`effect()` du constructeur.
   */
  private ensurePartitionDefaultLayout(): void {
    if (this.partition() === null) {
      this.selectLayout(PartitionLayout.BACK);
    }
  }

  /**
   * Point d'entrée unique des cases à cocher. Décocher un barnum déjà renseigné passe par une
   * confirmation, car le serveur supprimera fichiers et caractéristiques avec la ligne. À
   * l'annulation, la case a déjà été décochée visuellement par PrimeNG alors que l'état n'a pas
   * bougé : `writeValue(true)` (ControlValueAccessor, public via BaseEditableHolder) la recoche,
   * l'entrée `[ngModel]` n'ayant pas changé de valeur.
   */
  protected onCheckboxChange(
    group: OptionGroupDefinition,
    optionId: string,
    selected: boolean,
    checkbox: Checkbox,
  ): void {
    if (!selected && group.behaviour === OptionGroupBehaviour.STRUCTURE && this.hasStructureContent()) {
      this.confirmationService.confirm({
        header: 'Retirer le barnum / structure ?',
        message: 'Les fichiers envoyés et les caractéristiques saisies seront supprimés.',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Retirer',
        rejectLabel: 'Annuler',
        acceptButtonProps: { severity: 'danger' },
        rejectButtonProps: { outlined: true },
        accept: () => {
          this.formState.toggleOption(optionId, false);
          // Envoi immédiat : un recochage dans le délai d'autosave ferait sinon disparaître la
          // suppression (les fichiers confirmés partis) de ce qui est envoyé au serveur.
          this.formState.flushStandSave();
        },
        reject: () => checkbox.writeValue(true),
      });

      return;
    }

    // Dernière cloison décochée alors qu'un plan a été envoyé : le serveur supprimera ce plan.
    const lastPartitionRemoved =
      !selected &&
      group.behaviour === OptionGroupBehaviour.PARTITION &&
      !group.options.some((option) => option.id !== optionId && this.isSelected(option.id));
    if (lastPartitionRemoved && this.partitionAttachments().length > 0) {
      this.confirmationService.confirm({
        header: 'Retirer les cloisons ?',
        message: "Le plan d'implantation que vous avez envoyé sera supprimé.",
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Retirer',
        rejectLabel: 'Annuler',
        acceptButtonProps: { severity: 'danger' },
        rejectButtonProps: { outlined: true },
        accept: () => {
          this.formState.toggleOption(optionId, false);
          this.formState.flushStandSave();
        },
        reject: () => checkbox.writeValue(true),
      });

      return;
    }

    this.formState.toggleOption(optionId, selected);

    if (group.behaviour === OptionGroupBehaviour.PARTITION && selected) {
      this.ensurePartitionDefaultLayout();
    }
  }

  /**
   * Point d'entrée unique des groupes à choix unique (radio), pour que la pose de disposition
   * par défaut des Cloisons fonctionne aussi lorsque ce groupe est configuré en RADIO plutôt
   * qu'en CHECKBOX.
   */
  protected onRadioChange(group: OptionGroupDefinition, optionId: string | null): void {
    this.formState.selectSingleOption(group, optionId);

    if (group.behaviour === OptionGroupBehaviour.PARTITION && optionId !== null) {
      this.ensurePartitionDefaultLayout();
    }
  }

  /**
   * Point d'entrée unique des quantités numériques, pour que la pose de disposition par défaut
   * des Cloisons fonctionne aussi lorsque ce groupe est configuré en NUMBER.
   */
  protected onQuantityChange(group: OptionGroupDefinition, optionId: string, quantity: number): void {
    this.formState.setOptionQuantity(optionId, quantity);

    if (group.behaviour === OptionGroupBehaviour.PARTITION && quantity > 0) {
      this.ensurePartitionDefaultLayout();
    }
  }

  /**
   * Appelé par `EditionFormPageComponent` (via `@ViewChild`) au clic sur « Suivant ». Révèle les
   * erreurs à l'exposant et retourne la validité, pour bloquer la navigation sans dupliquer les
   * règles ailleurs.
   */
  validateAndTouch(): boolean {
    this.validationRevealed.set(true);

    return this.isValid();
  }

  /** Appelé par `EditionFormPageComponent` (via `@ViewChild`) au clic sur « Soumettre » du pied de formulaire. */
  submit(): void {
    if (!this.validateAndTouch()) {
      return;
    }
    this.formState.submitRegistrationOptions();
  }
}
