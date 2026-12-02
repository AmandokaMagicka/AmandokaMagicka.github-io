import { DatePipe } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DiceHistoryEntry, DiceHistoryService } from '../../core/dice/dice-history.service';
import { DiceRollError, DiceRollResult, DIE_SIDES, DieSides, MAX_DICE_PER_ROLL, MAX_MODIFIER_ABSOLUTE_VALUE, normalizeDiceExpression, ParsedDiceExpression, parseDiceExpression, RollMode, rollDiceExpression } from '../../../engine/dice/dice-engine';

@Component({
  selector: 'app-dice-page', standalone: true, imports: [DatePipe, FormsModule],
  template: `
    <section class="dice-page">
      <header class="page-heading"><p class="eyebrow">FERRAMENTAS DE JORNADA</p><h1>Dados &amp; rolagens</h1><p>Monte sua rolagem e veja como o resultado foi calculado.</p></header>
      <div class="dice-layout">
        <section class="roller-panel" aria-labelledby="roller-title">
          <p class="eyebrow">SUA ROLAGEM</p><h2 id="roller-title">Escolha e role</h2>
          <form (ngSubmit)="roll()" novalidate>
            <fieldset><legend>Tipo de dado</legend><div class="die-options">
              @for (side of dieSides; track side) { <button type="button" class="die-choice" [class.selected]="sides === side" [attr.aria-pressed]="sides === side" (click)="selectSides(side)"><span aria-hidden="true">{{ dieGlyph(side) }}</span>D{{ side }}</button> }
            </div></fieldset>
            <label class="field-title" for="count">Quantidade de dados</label>
            <div class="stepper"><button type="button" aria-label="Diminuir quantidade" [disabled]="count <= 1" (click)="adjustCount(-1)">−</button><input id="count" name="count" type="number" min="1" [max]="maxDice" step="1" [(ngModel)]="countInput" (ngModelChange)="countChanged($event)"/><button type="button" aria-label="Aumentar quantidade" [disabled]="count >= maxDice" (click)="adjustCount(1)">+</button></div>
            <small class="hint">{{ countDescription }}</small>
            <label class="field-title" for="modifier">Modificador (opcional)</label>
            <div class="stepper modifier-stepper" [class.positive]="modifier > 0" [class.negative]="modifier < 0"><button type="button" aria-label="Diminuir modificador" [disabled]="modifier <= -maxModifier" (click)="adjustModifier(-1)">−</button><input id="modifier" name="modifier" type="number" [min]="-maxModifier" [max]="maxModifier" step="1" [ngModel]="modifierInput" (ngModelChange)="modifierChanged($event)"/><button type="button" aria-label="Aumentar modificador" [disabled]="modifier >= maxModifier" (click)="adjustModifier(1)">+</button></div>
            <small class="hint">{{ modifierDescription }}</small>
            @if (isSingleD20) { <fieldset><legend>Modalidade de rolagem</legend><div class="mode-options"><button type="button" [class.active]="mode === 'normal'" (click)="setMode('normal')">Normal</button><button type="button" [class.active]="mode === 'advantage'" (click)="setMode('advantage')">Vantagem</button><button type="button" [class.active]="mode === 'disadvantage'" (click)="setMode('disadvantage')">Desvantagem</button></div><small class="hint">{{ modeDescription }}</small></fieldset> }
            <label class="field-title" for="dice-expression">Expressão de dados</label>
            <input class="expression-input" id="dice-expression" name="expression" [ngModel]="expression" (ngModelChange)="expressionChanged($event)" placeholder="ex: 2d6+3" autocomplete="off" aria-describedby="expression-hint"/>
            <small id="expression-hint" class="hint">{{ preview }}</small>
            @if (validationMessage) { <small class="validation" role="status">{{ validationMessage }}</small> }
            <button class="primary-button" type="submit" [disabled]="!canRoll || rolling">{{ rolling ? 'Rolando…' : 'Rolar ' + (parsed ? normalizedExpression : '') }}</button>
          </form>
          @if (errorMessage) { <p class="error-message" role="alert">{{ errorMessage }}</p> }
        </section>
        <section class="outcome-column" aria-live="polite" aria-label="Resultado da rolagem">
          @if (lastRoll) { <article class="result-card"><p class="eyebrow">RESULTADO DA ROLAGEM</p><p class="expression-label">Expressão: {{ lastRoll.expression }}{{ modeLabel(lastRoll.mode) }}</p><div class="die-results">@for (face of lastRoll.rolls; track resultSequence + '-' + $index) { <span class="die-face" [class.discarded]="!isKept(lastRoll, $index)" [attr.aria-label]="'Resultado ' + face + (!isKept(lastRoll, $index) ? ', descartado' : ', utilizado')">{{ face }}</span> }</div>
            @if (lastRoll.mode !== 'normal') { <p class="calculation">Resultado utilizado: {{ lastRoll.kept.join(', ') }}</p><small class="hint">O dado riscado foi descartado.</small> } @else { <p class="calculation">Soma dos dados: {{ lastRoll.kept.reduce(sum, 0) }}</p> }
            <p class="calculation">Modificador: {{ signed(lastRoll.modifier) }}</p><div class="total-block"><small>RESULTADO FINAL</small><strong>{{ lastRoll.total }}</strong></div>
          </article> } @else { <div class="empty-result"><span aria-hidden="true">◈</span><p>Seu resultado aparecerá aqui.</p></div> }
        </section>
      </div>
      <section class="history-section" aria-labelledby="history-title"><div class="history-heading"><div><p class="eyebrow">REGISTRO LOCAL</p><h2 id="history-title">Histórico de rolagens</h2></div>@if (history.length > 0) { <button class="clear-button" type="button" (click)="clearHistory()">Limpar histórico</button> }</div>
        @if (history.length === 0) { <p class="history-empty">Nenhuma rolagem registrada ainda.</p> } @else { <ol class="history-list">@for (entry of history; track entry.createdAt + '-' + $index) { <li class="history-entry"><div><strong>{{ entry.result.expression }}</strong><small>{{ modeLabel(entry.result.mode) || 'Normal' }} · {{ entry.createdAt | date:'dd/MM/yyyy HH:mm' }}</small></div><div class="history-faces" [attr.aria-label]="'Dados: ' + entry.result.rolls.join(', ')">@for (face of entry.result.rolls; track $index) { <span [class.discarded]="!isKept(entry.result, $index)">{{ face }}</span> }</div><strong class="history-total">{{ entry.result.total }}</strong></li> }</ol> }</section>
    </section>
  `,
})
export class DicePage {
  readonly dieSides = DIE_SIDES;
  readonly maxDice = MAX_DICE_PER_ROLL;
  readonly maxModifier = MAX_MODIFIER_ABSOLUTE_VALUE;
  sides: DieSides = 20;
  count = 1;
  modifier = 0;
  countInput: number | null = 1;
  modifierInput: number | null = 0;
  mode: RollMode = 'normal';
  expression = '1d20';
  parsed: ParsedDiceExpression | null = parseDiceExpression(this.expression);
  lastRoll: DiceRollResult | null = null;
  errorMessage = '';
  resultSequence = 0;
  rolling = false;
  private rollTimer: ReturnType<typeof setTimeout> | null = null;
  constructor(private readonly diceHistory: DiceHistoryService) {}
  get history(): DiceHistoryEntry[] { return this.diceHistory.history; }
  get isSingleD20(): boolean { return this.parsed?.sides === 20 && this.parsed.count === 1; }
  get canRoll(): boolean { return this.parsed !== null && !this.rolling; }
  get normalizedExpression(): string { return this.parsed ? normalizeDiceExpression(this.parsed) : ''; }
  get countDescription(): string { return `Você vai rolar ${this.count} ${this.count === 1 ? 'dado' : 'dados'} de ${this.sides} faces.`; }
  get modifierDescription(): string { return this.modifier === 0 ? 'Nenhum bônus ou penalidade.' : this.modifier > 0 ? `Adiciona ${this.modifier} ao resultado.` : `Subtrai ${Math.abs(this.modifier)} do resultado.`; }
  get modeDescription(): string { return this.mode === 'advantage' ? 'Rola dois D20 e utiliza o maior resultado.' : this.mode === 'disadvantage' ? 'Rola dois D20 e utiliza o menor resultado.' : 'Rola um D20 e utiliza o resultado.'; }
  get preview(): string { if (!this.parsed) return 'Utilize uma expressão como 2d6+3.'; const { count, sides, modifier } = this.parsed; return `Rolar ${count === 1 ? 'um' : count} ${count === 1 ? 'D' : 'dados de '}${count === 1 ? sides : `${sides} faces`}${this.mode === 'advantage' ? ', escolher o maior resultado' : this.mode === 'disadvantage' ? ', escolher o menor resultado' : ''}${modifier > 0 ? ` e adicionar ${modifier}` : modifier < 0 ? ` e subtrair ${Math.abs(modifier)}` : ''}.`; }
  get validationMessage(): string { if (this.expression.trim() === '') return 'Escolha um dado ou digite uma expressão.'; if (!this.parsed && /^(?:\d*d(?:4|6|8|10|12|20|100)?[+-]?|\d*)$/i.test(this.expression.replace(/\s/g, ''))) return ''; return this.parsed ? '' : 'Utilize uma expressão como 2d6+3.'; }
  selectSides(sides: DieSides): void { this.sides = sides; this.updateFromControls(); }
  adjustCount(delta: number): void { this.countChanged(Math.max(1, Math.min(this.maxDice, this.count + delta))); }
  countChanged(value: number | null): void { this.countInput = value; if (value === null || !Number.isInteger(value)) { this.invalidateParsed(); return; } this.count = Math.max(1, Math.min(this.maxDice, value)); this.countInput = this.count; this.updateFromControls(); }
  adjustModifier(delta: number): void { this.modifierChanged(Math.max(-this.maxModifier, Math.min(this.maxModifier, this.modifier + delta))); }
  modifierChanged(value: number | null): void { this.modifierInput = value; if (value === null || !Number.isInteger(value) || Math.abs(value) > this.maxModifier) { this.invalidateParsed(); return; } this.modifier = value; this.updateFromControls(); }
  expressionChanged(value: string): void {
    this.expression = value; this.errorMessage = '';
    try { const parsed = parseDiceExpression(value); this.parsed = parsed; this.count = parsed.count; this.countInput = parsed.count; this.sides = parsed.sides; this.modifier = parsed.modifier; this.modifierInput = parsed.modifier; if (parsed.count !== 1 || parsed.sides !== 20) this.mode = 'normal'; }
    catch { this.parsed = null; }
  }
  setMode(mode: RollMode): void { this.mode = mode; }
  roll(): void {
    if (!this.canRoll || !this.parsed) return;
    try { const result = rollDiceExpression(this.expression, this.isSingleD20 ? this.mode : 'normal'); this.lastRoll = result; this.diceHistory.add(result); this.resultSequence++; this.errorMessage = ''; this.rolling = true; this.rollTimer = setTimeout(() => { this.rolling = false; this.rollTimer = null; }, 450); }
    catch (error) { this.errorMessage = error instanceof DiceRollError ? error.message : 'Não foi possível realizar a rolagem.'; }
  }
  clearHistory(): void { this.diceHistory.clear(); }
  signed(value: number): string { return value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0'; }
  modeLabel(mode: RollMode): string { return mode === 'advantage' ? ' · Vantagem' : mode === 'disadvantage' ? ' · Desvantagem' : ''; }
  isKept(result: DiceRollResult, index: number): boolean { if (result.rolls.length === result.kept.length) return true; return result.rolls[index] === result.kept[0] && result.rolls.indexOf(result.kept[0]) === index; }
  dieGlyph(side: DieSides): string { return side === 4 ? '◆' : side === 6 ? '⬟' : side === 8 ? '✦' : side === 10 ? '◇' : side === 12 ? '✧' : side === 20 ? '⬢' : '◎'; }
  sum(a: number, b: number): number { return a + b; }
  private updateFromControls(): void { this.expression = `${this.count}d${this.sides}${this.modifier > 0 ? `+${this.modifier}` : this.modifier < 0 ? this.modifier : ''}`; this.parsed = parseDiceExpression(this.expression); this.errorMessage = ''; if (!this.isSingleD20) this.mode = 'normal'; }
  private invalidateParsed(): void { this.parsed = null; }
}
