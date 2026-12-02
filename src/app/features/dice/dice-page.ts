import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DiceHistoryEntry, DiceHistoryService } from '../../core/dice/dice-history.service';
import { DiceRollError, DiceRollResult, DIE_SIDES, DieSides, MAX_DICE_PER_ROLL, MAX_MODIFIER_ABSOLUTE_VALUE, normalizeDiceExpression, ParsedDiceExpression, parseDiceExpression, resolveDiceRollFromFaces, RollMode, rollDiceExpression } from '../../../engine/dice/dice-engine';
import { ArcaneDiceTableComponent } from './arcane-dice-table';

type RollContext = 'free' | 'check' | 'save' | 'attack';

@Component({
  selector: 'app-dice-page', standalone: true, imports: [DatePipe, FormsModule, ArcaneDiceTableComponent],
  template: `
    <section class="dice-page">
      <header class="page-heading"><p class="eyebrow">FERRAMENTAS DE JORNADA</p><h1>Dados &amp; rolagens</h1><p>Prepare a jogada, lance os dados na mesa arcana e confira cada etapa do cálculo.</p></header>
      <div class="dice-layout">
        <section class="roller-panel" aria-labelledby="roller-title"><p class="eyebrow">PREPARE A JOGADA</p><h2 id="roller-title">Configuração</h2>
          <form (ngSubmit)="roll()" novalidate>
            <label class="field-title" for="context">Contexto</label><select id="context" name="context" [ngModel]="context" (ngModelChange)="setContext($event)"><option value="free">Rolagem livre</option><option value="check">Teste de atributo</option><option value="save">Teste de resistência</option><option value="attack">Jogada de ataque</option></select>
            @if (context !== 'free') { <label class="field-title" for="target">{{ context === 'attack' ? 'Classe de Armadura (CA)' : 'Classe de Dificuldade (CD)' }}</label><input id="target" name="target" type="number" step="1" [(ngModel)]="target" placeholder="Informe o valor"/> }
            <fieldset [disabled]="context !== 'free'"><legend>Tipo de dado</legend><div class="die-options">@for (side of dieSides; track side) { <button type="button" class="die-choice" [class.selected]="sides === side" [attr.aria-pressed]="sides === side" (click)="selectSides(side)"><span class="die-choice-label">D{{ side }}</span></button> }</div></fieldset>
            <label class="field-title" for="count">Quantidade</label><div class="stepper"><button type="button" aria-label="Diminuir quantidade" [disabled]="count <= 1" (click)="adjustCount(-1)">−</button><input id="count" name="count" type="number" min="1" [max]="maxDice" [(ngModel)]="countInput" (ngModelChange)="countChanged($event)"/><button type="button" aria-label="Aumentar quantidade" [disabled]="count >= maxDice" (click)="adjustCount(1)">+</button></div>
            <label class="field-title" for="modifier">Modificador</label><div class="stepper"><button type="button" aria-label="Diminuir modificador" (click)="adjustModifier(-1)">−</button><input id="modifier" name="modifier" type="number" [min]="-maxModifier" [max]="maxModifier" [(ngModel)]="modifierInput" (ngModelChange)="modifierChanged($event)"/><button type="button" aria-label="Aumentar modificador" (click)="adjustModifier(1)">+</button></div>
            <fieldset [disabled]="context !== 'free'"><legend>Modalidade</legend><div class="mode-options"><button type="button" [attr.aria-pressed]="mode === 'normal'" [class.active]="mode === 'normal'" (click)="setMode('normal')">Normal</button><button type="button" [attr.aria-pressed]="mode === 'advantage'" [class.active]="mode === 'advantage'" (click)="setMode('advantage')">Vantagem</button><button type="button" [attr.aria-pressed]="mode === 'disadvantage'" [class.active]="mode === 'disadvantage'" (click)="setMode('disadvantage')">Desvantagem</button></div></fieldset>
            <label class="field-title" for="dice-expression">Expressão de dados</label><input id="dice-expression" name="expression" [ngModel]="expression" (ngModelChange)="expressionChanged($event)" placeholder="ex: 2d6+3" autocomplete="off"/><small class="hint">{{ preview }}</small>
            <button class="primary-button" type="submit" [disabled]="!canRoll || rolling">{{ rolling ? 'Os dados estão rolando…' : 'Rolar ' + (parsed ? normalizedExpression : '') }}</button>
          </form>@if (errorMessage) { <p class="error-message" role="alert">{{ errorMessage }}</p> }
          <div class="table-options"><label><input type="checkbox" [(ngModel)]="animationsEnabled" name="animations"/> Animações</label><label><input type="checkbox" [(ngModel)]="soundEnabled" name="sound"/> Sons</label><label class="volume">Volume <input type="range" min="0" max="1" step="0.05" [(ngModel)]="volume" name="volume"/></label><button type="button" class="utility-button" (click)="instantRoll()">Rolagem instantânea</button><button type="button" class="utility-button" (click)="toggleFullscreen()">{{ fullscreen ? 'Sair da tela cheia' : 'Mesa em tela cheia' }}</button></div>
          @if (context === 'free' && mode !== 'normal') { <small class="hint">Vantagem e desvantagem com conjuntos completos são uma liberdade deste rolador manual; não são regra geral de D&amp;D.</small> }
        </section>
        <section class="table-panel" aria-live="polite" aria-label="Mesa de rolagem" [class.rolling]="rolling" [class.success]="outcome === 'Sucesso' || outcome === 'Acerto'" [class.failure]="outcome === 'Falha' || outcome === 'Erro automático'" [class.critical]="outcome === 'Acerto crítico'">
          <div class="table-head"><span>✦ MESA ARCANA ✦</span><div class="table-head-actions"><button type="button" class="utility-button" aria-label="Limpar mesa" title="Limpar mesa" (click)="clearTable()">Limpar</button><button type="button" class="utility-button" aria-label="Alternar tela cheia" (click)="toggleFullscreen()">⛶</button></div></div>
          <div class="arcane-ring"><span class="star star-one" aria-hidden="true">✧</span><span class="star star-two" aria-hidden="true">✦</span><app-arcane-dice-table [showReadyMessage]="!lastRoll" />
            @if (lastRoll && !lastRollUsed3d) { <p class="instant-faces">{{ lastRoll.rolls.join(' · ') }}</p> }
            @if (lastRoll && lastRoll.rolls.length > visualDieLimit) { <small class="visual-limit">A mesa mostra até {{ visualDieLimit }} dados por rolagem; o cálculo inclui todos os {{ lastRoll.rolls.length }} resultados.</small> }
          </div>
          @if (lastRoll) { <article class="result-card"><div class="result-title"><span class="eyebrow">{{ lastRoll.expression }} · {{ lastRoll.mode === 'normal' ? 'Normal' : lastRoll.mode === 'advantage' ? 'Vantagem' : 'Desvantagem' }}</span>@if (outcome) { <strong class="outcome-label">{{ outcome }}</strong> }@else if (lastRoll.naturalResult) { <strong class="outcome-label">Natural {{ lastRoll.naturalResult }}</strong> }</div>
            <div class="math-row kept-set"><span>{{ lastRoll.mode === 'normal' ? 'Dados usados' : 'Conjunto utilizado' }}</span><strong>{{ lastRoll.kept.join(' + ') }} = {{ lastRoll.kept.reduce(sum, 0) }}</strong></div>
            @if (lastRoll.mode !== 'normal') { <div class="math-row discarded-set"><span>Conjunto descartado</span><strong>{{ discardedFaces(lastRoll).join(' + ') }} = {{ discardedFaces(lastRoll).reduce(sum, 0) }}</strong></div> }
            <div class="math-row"><span>Modificador</span><strong>{{ signed(lastRoll.modifier) }}</strong></div><div class="total-block"><small>RESULTADO FINAL</small><strong>{{ lastRoll.total }}</strong></div>
          </article> } @else { <p class="table-prompt">A expressão e o resultado surgirão aqui.</p> }
        </section>
      </div>
      <section class="history-section"><div class="history-heading"><div><p class="eyebrow">REGISTRO LOCAL</p><h2>Histórico de rolagens</h2></div>@if (history.length) { <button class="utility-button" type="button" (click)="clearHistory()">Limpar</button> }</div>
        @if (!history.length) { <p class="history-empty">Nenhuma rolagem registrada ainda.</p> } @else { <ol class="history-list">@for (entry of history; track entry.createdAt + '-' + $index) { <li><button class="history-entry" type="button" [class.history-selected]="selectedHistory === entry" (click)="showHistory(entry)"><span><strong>{{ entry.result.expression }}</strong><small>{{ modeName(entry.result.mode) }} · {{ entry.createdAt | date:'dd/MM/yyyy HH:mm' }}</small></span><span class="history-faces">{{ entry.result.rolls.join(' · ') }}</span><strong class="history-total">{{ entry.result.total }}</strong></button></li> }</ol> }</section>
    </section>
  `,
})
export class DicePage implements OnDestroy {
  @ViewChild(ArcaneDiceTableComponent) private arcaneTable?: ArcaneDiceTableComponent;
  readonly visualDieLimit = typeof window !== 'undefined' && window.innerWidth <= 600 ? 12 : 24;
  readonly dieSides = DIE_SIDES; readonly maxDice = MAX_DICE_PER_ROLL; readonly maxModifier = MAX_MODIFIER_ABSOLUTE_VALUE;
  sides: DieSides = 20; count = 1; modifier = 0; countInput: number | null = 1; modifierInput: number | null = 0; mode: RollMode = 'normal'; context: RollContext = 'free'; target: number | null = null;
  expression = '1d20'; parsed: ParsedDiceExpression | null = parseDiceExpression(this.expression); lastRoll: DiceRollResult | null = null; lastRollUsed3d = false; errorMessage = ''; resultSequence = 0; rolling = false; animationsEnabled = true; soundEnabled = false; volume = 0.35; fullscreen = false; selectedHistory: DiceHistoryEntry | null = null;
  private rollTimer: ReturnType<typeof setTimeout> | null = null;
  private physicsTimeout: ReturnType<typeof setTimeout> | null = null;
  private rollSequence = 0;
  constructor(private readonly diceHistory: DiceHistoryService, private readonly changeDetector: ChangeDetectorRef) {}
  get history(): DiceHistoryEntry[] { return this.diceHistory.history; }
  get canRoll(): boolean { return this.parsed !== null && !this.rolling && (this.context === 'free' || (this.target !== null && Number.isInteger(Number(this.target)))); }
  get normalizedExpression(): string { return this.parsed ? normalizeDiceExpression(this.parsed) : ''; }
  get countDescription(): string { return this.mode === 'normal' ? `Você vai rolar ${this.count} ${this.count === 1 ? 'dado' : 'dados'} de ${this.sides} faces.` : `Você vai rolar dois conjuntos de ${this.count} dados de ${this.sides} faces e comparar as somas.`; }
  get modifierDescription(): string { return this.modifier === 0 ? 'Nenhum bônus ou penalidade.' : `${this.mode === 'normal' ? '' : 'Após escolher o conjunto, '}${this.modifier > 0 ? `adiciona ${this.modifier}` : `subtrai ${Math.abs(this.modifier)}`} ao resultado.`; }
  get preview(): string { return this.context === 'free' ? `${this.mode === 'normal' ? `rolar ${this.count}d${this.sides}` : `rolar dois conjuntos de ${this.count}d${this.sides} e escolher a ${this.mode === 'advantage' ? 'maior' : 'menor'} soma`}${this.modifier > 0 ? ` e adicionar ${this.modifier}` : this.modifier < 0 ? ` e subtrair ${Math.abs(this.modifier)}` : ''}.` : `D20 contra ${this.context === 'attack' ? 'CA' : 'CD'} informada.`; }
  selectSides(sides: DieSides): void { this.sides = sides; this.updateFromControls(); }
  setContext(value: RollContext): void { this.context = value; if (value !== 'free') { this.sides = 20; this.mode = 'normal'; this.updateFromControls(); } }
  setMode(mode: RollMode): void { this.mode = mode; }
  adjustCount(delta: number): void { this.countChanged(Math.max(1, Math.min(this.maxDice, this.count + delta))); }
  countChanged(value: number | null): void { this.countInput = value; if (value === null || !Number.isInteger(value)) { this.parsed = null; return; } this.count = Math.max(1, Math.min(this.maxDice, value)); this.countInput = this.count; this.updateFromControls(); }
  adjustModifier(delta: number): void { this.modifierChanged(Math.max(-this.maxModifier, Math.min(this.maxModifier, this.modifier + delta))); }
  modifierChanged(value: number | null): void { this.modifierInput = value; if (value === null || !Number.isInteger(value) || Math.abs(value) > this.maxModifier) { this.parsed = null; return; } this.modifier = value; this.updateFromControls(); }
  expressionChanged(value: string): void { this.expression = value; try { const p = parseDiceExpression(value); this.parsed = p; this.count = p.count; this.countInput = p.count; this.sides = p.sides; this.modifier = p.modifier; this.modifierInput = p.modifier; } catch { this.parsed = null; } }
  roll(): void { this.performRoll(false); }
  instantRoll(): void { this.performRoll(true); }
  private performRoll(instant: boolean): void {
    if (!this.canRoll || !this.parsed) return;
    const expression = this.expression;
    const mode = this.context === 'free' ? this.mode : 'normal';
    const context = this.context;
    const target = context === 'free' ? null : Number(this.target);
    const parsed = this.parsed;
    const motionAllowed = this.animationsEnabled && !(typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!instant && motionAllowed && this.arcaneTable && parsed.count * (mode === 'normal' ? 1 : 2) <= this.visualDieLimit) {
      const sequence = ++this.rollSequence;
      this.rolling = true; this.lastRoll = null; this.lastRollUsed3d = false; this.errorMessage = '';
      if (this.soundEnabled) this.playDiceSound();
      this.physicsTimeout = setTimeout(() => {
        if (sequence !== this.rollSequence) return;
        this.rollSequence++;
        this.arcaneTable?.clear();
        this.errorMessage = 'A física 3D demorou demais; foi usada a rolagem instantânea.';
        this.completeRoll(rollDiceExpression(expression, mode), context, target, false);
      }, 10_000);
      void this.arcaneTable.roll(parsed.sides, parsed.count * (mode === 'normal' ? 1 : 2)).then((faces) => {
        if (sequence !== this.rollSequence) return;
        if (this.physicsTimeout) clearTimeout(this.physicsTimeout);
        this.completeRoll(resolveDiceRollFromFaces(expression, mode, faces), context, target, true);
      }).catch(() => {
        if (sequence !== this.rollSequence) return;
        if (this.physicsTimeout) clearTimeout(this.physicsTimeout);
        this.arcaneTable?.clear();
        this.errorMessage = 'Mesa 3D indisponível; foi usada a rolagem instantânea.';
        this.completeRoll(rollDiceExpression(expression, mode), context, target, false);
      });
      return;
    }
    this.rollSequence++;
    if (this.physicsTimeout) clearTimeout(this.physicsTimeout);
    this.arcaneTable?.clear();
    try {
      this.completeRoll(rollDiceExpression(expression, mode), context, target, false);
      this.errorMessage = '';
    } catch (error) { this.errorMessage = error instanceof DiceRollError ? error.message : 'Não foi possível realizar a rolagem.'; }
  }
  private completeRoll(result: DiceRollResult, context: RollContext, target: number | null, used3d: boolean): void {
    this.lastRoll = result; this.lastRollUsed3d = used3d; this.diceHistory.add(result, context, target); this.selectedHistory = null; this.resultSequence++; this.rolling = false;
    if (this.rollTimer) { clearTimeout(this.rollTimer); this.rollTimer = null; }
    if (this.physicsTimeout) { clearTimeout(this.physicsTimeout); this.physicsTimeout = null; }
    this.changeDetector.detectChanges();
  }
  ngOnDestroy(): void { this.rollSequence++; if (this.rollTimer) clearTimeout(this.rollTimer); if (this.physicsTimeout) clearTimeout(this.physicsTimeout); }
  private playDiceSound(): void { try { const AudioContextType = window.AudioContext; const audio = new AudioContextType(); const oscillator = audio.createOscillator(); const gain = audio.createGain(); oscillator.type = 'triangle'; oscillator.frequency.setValueAtTime(180, audio.currentTime); oscillator.frequency.exponentialRampToValueAtTime(65, audio.currentTime + 0.28); gain.gain.setValueAtTime(Math.max(0.001, this.volume * 0.08), audio.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.3); oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + 0.3); oscillator.onended = () => void audio.close(); } catch { /* áudio indisponível no navegador */ } }
  async toggleFullscreen(): Promise<void> { try { if (!document.fullscreenElement) { await document.querySelector('.table-panel')?.requestFullscreen(); this.fullscreen = true; } else { await document.exitFullscreen(); this.fullscreen = false; } } catch { this.fullscreen = false; } }
  showHistory(entry: DiceHistoryEntry): void { this.rollSequence++; if (this.physicsTimeout) clearTimeout(this.physicsTimeout); this.arcaneTable?.clear(); this.lastRoll = entry.result; this.lastRollUsed3d = false; this.context = entry.context ?? 'free'; this.target = entry.target ?? null; this.selectedHistory = entry; this.resultSequence++; this.rolling = false; if (this.rollTimer) clearTimeout(this.rollTimer); }
  clearTable(): void { this.rollSequence++; if (this.physicsTimeout) clearTimeout(this.physicsTimeout); this.arcaneTable?.clear(); this.lastRoll = null; this.lastRollUsed3d = false; this.selectedHistory = null; this.rolling = false; this.changeDetector.detectChanges(); }
  clearHistory(): void { this.diceHistory.clear(); this.selectedHistory = null; }
  outcomeFor(result: DiceRollResult): string { if (this.context === 'free') return ''; if (this.context === 'attack' && result.naturalResult === 20) return 'Acerto crítico'; if (this.context === 'attack' && result.naturalResult === 1) return 'Erro automático'; const label = result.total >= Number(this.target) ? (this.context === 'attack' ? 'Acerto' : 'Sucesso') : (this.context === 'attack' ? 'Erro' : 'Falha'); return label; }
  get outcome(): string { return this.lastRoll ? this.outcomeFor(this.lastRoll) : ''; }
  discardedFaces(result: DiceRollResult): number[] { return result.rolls.filter((_, i) => !this.isKept(result, i)); }
  isKept(result: DiceRollResult, index: number): boolean { if (result.mode === 'normal') return true; const count = result.count; const a = result.rolls.slice(0, count).reduce(this.sum, 0); const b = result.rolls.slice(count).reduce(this.sum, 0); const first = result.mode === 'advantage' ? a >= b : a <= b; return first ? index < count : index >= count; }
  signed(value: number): string { return value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0'; }
  modeName(mode: RollMode): string { return mode === 'normal' ? 'Normal' : mode === 'advantage' ? 'Vantagem' : 'Desvantagem'; }
  sum(a: number, b: number): number { return a + b; }
  private updateFromControls(): void { this.expression = `${this.count}d${this.sides}${this.modifier > 0 ? `+${this.modifier}` : this.modifier < 0 ? this.modifier : ''}`; this.parsed = parseDiceExpression(this.expression); this.errorMessage = ''; }
}
