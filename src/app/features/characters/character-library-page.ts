import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { CatalogCategory, CatalogFile, CatalogLocaleBundle } from '../../../engine/catalog/catalog-types';
import { CharacterCatalogReference, CharacterRecord } from '../../../engine/characters/character';
import { localizedCatalogName } from '../../../engine/catalog/catalog-localization';
import { AbilityName, effectiveAbilityScore } from '../../../engine/rules/abilities';
import { CharacterService } from '../../core/characters/character.service';
import { CatalogDataService } from '../../core/services/catalog-data.service';

@Component({
  selector: 'app-character-library-page', standalone: true, imports: [DatePipe, RouterLink],
  template: `
    <main class="character-library" aria-labelledby="library-title">
      <header class="library-heading"><p class="eyebrow">SUA JORNADA</p><h1 id="library-title">Meus personagens</h1><p>Consulte suas fichas e leve seus personagens com você em arquivos JSON.</p><div class="library-actions"><a class="primary-action" routerLink="/personagens/criar">Criar personagem <span aria-hidden="true">↗</span></a><button class="secondary-action" type="button" (click)="openImport()" [disabled]="busy">Importar JSON</button><input #filePicker class="visually-hidden" type="file" accept="application/json,.json" (change)="importFile($event)" aria-label="Escolher arquivo de personagem JSON" /></div></header>
      @if (loading) { <p class="library-message" role="status">Carregando personagens…</p> }
      @if (error) { <p class="library-message error" role="alert">{{ error }}</p> }
      @if (message) { <p class="library-message success" role="status">{{ message }}</p> }
      @if (!loading && !characters.length) { <section class="library-empty"><span aria-hidden="true">✧</span><h2>Sua coleção começa aqui</h2><p>Crie um personagem ou importe uma ficha JSON para vê-la nesta biblioteca.</p></section> }
      <section class="character-grid" aria-label="Personagens salvos">
        @for (character of characters; track character.id) {
          <article class="character-card">
            <div class="character-card-heading"><span class="status" [attr.data-status]="character.status">{{ statusLabel(character.status) }}</span><small>Nível {{ totalLevel(character) }} · {{ character.experience }} XP</small></div>
            <h2>{{ character.name }}</h2>
            <p class="character-summary">{{ referenceName(character.species) }} · {{ classSummary(character) }}</p>
            <p class="character-background">{{ referenceName(character.background) }}</p>
            <div class="character-actions">
              @if (character.status === 'draft') { <button type="button" class="text-action" (click)="resume(character)">Continuar rascunho</button> }
              <button type="button" class="secondary-action" (click)="exportCharacter(character)" [disabled]="busy">Exportar JSON</button>
            </div>
            <details class="character-details"><summary>Ver ficha</summary>
              @if (character.identity?.nickname || character.identity?.age || character.identity?.appearance) { <section><h3>Identidade</h3><p>@if (character.identity?.nickname) { <span>{{ character.identity?.nickname }} · </span> }@if (character.identity?.age) { <span>{{ character.identity?.age }} anos · </span> }{{ character.identity?.alignment || '' }}</p>@if (character.identity?.appearance) { <p>{{ character.identity?.appearance }}</p> }</section> }
              @if (character.abilities) { <section><h3>Atributos</h3><div class="ability-list">@for (ability of abilityNames; track ability) { <span>{{ abilityLabels[ability] }} <b>{{ effectiveScore(character, ability) }}</b></span> }</div></section> }
              @if (character.narrative.backstory || character.narrative.personality || character.narrative.ideals || character.narrative.bonds || character.narrative.flaws || character.narrative.objectives || character.narrative.motivations) { <section><h3>História e personalidade</h3>@if (character.narrative.backstory) { <p>{{ character.narrative.backstory }}</p> }@if (character.narrative.personality) { <p><b>Personalidade:</b> {{ character.narrative.personality }}</p> }@if (character.narrative.ideals) { <p><b>Ideais:</b> {{ character.narrative.ideals }}</p> }@if (character.narrative.bonds) { <p><b>Vínculos:</b> {{ character.narrative.bonds }}</p> }@if (character.narrative.flaws) { <p><b>Defeitos:</b> {{ character.narrative.flaws }}</p> }@if (character.narrative.objectives) { <p><b>Objetivos:</b> {{ character.narrative.objectives }}</p> }@if (character.narrative.motivations) { <p><b>Motivações:</b> {{ character.narrative.motivations }}</p> }</section> }
              @if (character.spellSelections?.length || character.spells.length) { <section><h3>Magias</h3><p>{{ spellNames(character) }}</p></section> }
              @if (character.inventory.length) { <section><h3>Inventário</h3><ul>@for (item of character.inventory; track $index) { <li>{{ referenceName(item.item) }} × {{ item.quantity }}</li> }</ul></section> }
              <small class="updated-at">Atualizado em {{ character.updatedAt | date:'dd/MM/yyyy HH:mm' }}</small>
            </details>
          </article>
        }
      </section>
      <a class="back-link" routerLink="/perfil">Voltar ao perfil</a>
    </main>
  `,
  styleUrl: './character-library-page.css',
})
export class CharacterLibraryPage implements OnInit {
  private readonly charactersService = inject(CharacterService);
  private readonly catalogData = inject(CatalogDataService);
  private readonly router = inject(Router);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly abilityNames: readonly AbilityName[] = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'];
  readonly abilityLabels: Record<AbilityName, string> = {
    strength: 'Força', dexterity: 'Destreza', constitution: 'Constituição', intelligence: 'Inteligência', wisdom: 'Sabedoria', charisma: 'Carisma',
  };
  characters: CharacterRecord[] = [];
  catalogs: ReadonlyMap<CatalogCategory, CatalogFile> = new Map();
  locale?: CatalogLocaleBundle;
  loading = true;
  busy = false;
  error = '';
  message = '';

  async ngOnInit(): Promise<void> { await this.refresh(); }

  async refresh(): Promise<void> {
    this.loading = true;
    this.error = '';
    try {
      const [records, bundle] = await Promise.all([this.charactersService.list(), this.catalogData.loadBundle()]);
      this.characters = records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      this.catalogs = bundle.catalogs;
      this.locale = bundle.locale;
    } catch (error) { this.error = errorMessage(error); }
    finally { this.loading = false; this.changeDetector.detectChanges(); }
  }

  openImport(): void { document.querySelector<HTMLInputElement>('.character-library input[type=file]')?.click(); }

  async importFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 2_000_000) { this.error = 'O arquivo deve ter no máximo 2 MB.'; return; }
    this.busy = true; this.error = ''; this.message = '';
    try {
      const imported = await this.charactersService.importJson(await file.text());
      await this.refresh();
      this.message = `“${imported.name}” foi importado para esta conta.`;
    } catch (error) { this.error = errorMessage(error); }
    finally { this.busy = false; this.changeDetector.detectChanges(); }
  }

  async exportCharacter(character: CharacterRecord): Promise<void> {
    this.busy = true; this.error = ''; this.message = '';
    try {
      const json = await this.charactersService.exportJson(character.id);
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }));
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = `${safeFilename(character.name)}.amandoka.json`; anchor.click();
      URL.revokeObjectURL(url);
      this.message = `Arquivo JSON de “${character.name}” exportado.`;
    } catch (error) { this.error = errorMessage(error); }
    finally { this.busy = false; this.changeDetector.detectChanges(); }
  }

  resume(character: CharacterRecord): void { void this.router.navigate(['/personagens/criar'], { queryParams: { draft: character.id } }); }
  referenceName(reference?: CharacterCatalogReference): string {
    if (!reference) return 'Ainda não escolhido';
    const record = this.catalogs.get(reference.category)?.records.find(item => item.id === reference.id);
    return record ? localizedCatalogName(record, this.locale) : reference.id;
  }
  classSummary(character: CharacterRecord): string {
    return character.classProgression.length ? character.classProgression.map(item => `${this.referenceName({ id: item.classId, category: 'classes' })} ${item.levels}`).join(' / ') : 'Classe pendente';
  }
  totalLevel(character: CharacterRecord): number { return character.classProgression.reduce((sum, item) => sum + item.levels, 0); }
  statusLabel(status: CharacterRecord['status']): string { return ({ draft: 'Rascunho', complete: 'Concluído', 'in-adventure': 'Em aventura' })[status]; }
  effectiveScore(character: CharacterRecord, ability: AbilityName): number { return character.abilities ? effectiveAbilityScore(character.abilities[ability]) : 0; }
  spellNames(character: CharacterRecord): string {
    const references = character.spellSelections?.map(item => item.spell) ?? character.spells;
    return references.map(reference => this.referenceName(reference)).join(', ');
  }
}

function safeFilename(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'personagem';
}

function errorMessage(error: unknown): string { return error instanceof Error ? error.message : 'Não foi possível concluir a operação.'; }
