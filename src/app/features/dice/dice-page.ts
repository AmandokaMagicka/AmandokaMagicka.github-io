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
  styles: `:host{display:block}.dice-page{max-width:1120px;display:grid;gap:1.7rem}.page-heading{padding:.2rem 0}.eyebrow{color:var(--bronze);font-size:.64rem;letter-spacing:.17em;margin:0 0 .65rem}h1{color:var(--ivory);font:500 clamp(2.2rem,5vw,3.45rem)/1.1 var(--font-display);margin:0}.page-heading>p:last-child{max-width:650px;color:var(--text-muted);line-height:1.65}h2{color:var(--ivory);font:500 1.35rem var(--font-display);margin:0 0 1.2rem}.dice-layout{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(260px,.95fr);gap:1rem}.roller-panel,.result-card,.empty-result{border:1px solid var(--line);background:linear-gradient(125deg,#201f1c,#191817);padding:1.2rem}.roller-panel form{display:grid;gap:.65rem}fieldset{border:0;padding:0;margin:.25rem 0}.field-title,legend{color:var(--ivory);font-size:.79rem;margin:0 0 .35rem}.die-options{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:.35rem}.die-choice{display:grid;justify-items:center;gap:.25rem;color:var(--text-muted);background:#151515;border:1px solid var(--line);padding:.45rem .2rem;cursor:pointer}.die-choice span{color:var(--bronze);font-size:1.2rem}.die-choice.selected,.die-choice:focus-visible{color:var(--ivory);border-color:var(--bronze);outline:1px solid var(--bronze)}.stepper{display:grid;grid-template-columns:42px minmax(60px,1fr) 42px;max-width:290px}.stepper button,.stepper input,.expression-input{color:var(--ivory);background:#151515;border:1px solid var(--line);min-height:42px}.stepper button{font-size:1.2rem;cursor:pointer}.stepper button:disabled{opacity:.4;cursor:not-allowed}.stepper input{text-align:center;width:100%;font:inherit}.stepper.positive input{color:#a8c7a1}.stepper.negative input{color:#d39999}.expression-input{width:100%;padding:.68rem .75rem;font:inherit}.expression-input::placeholder{color:#8e8779;font-size:.86em;opacity:1}input:focus-visible,button:focus-visible{outline:2px solid var(--bronze);outline-offset:2px}.hint{display:block;color:var(--text-faint);font-size:.68rem;line-height:1.5;margin-top:.15rem}.mode-options{display:flex;gap:.4rem}.mode-options button{padding:.48rem .7rem;color:var(--text-muted);background:#151515;border:1px solid var(--line);cursor:pointer}.mode-options button.active{color:var(--ivory);border-color:var(--bronze)}.primary-button,.clear-button{padding:.73rem .95rem;color:#151515;background:var(--bronze);border:1px solid var(--bronze);font:500 .8rem var(--font-body);cursor:pointer}.primary-button{justify-self:start;min-width:170px}.primary-button:disabled{opacity:.42;cursor:not-allowed}.validation,.error-message{color:#e2a0a0;font-size:.74rem}.outcome-column{min-width:0}.result-card{min-height:100%;display:flex;flex-direction:column;align-items:center;text-align:center;animation:reveal-result .34s ease-out both}.result-card .eyebrow{align-self:flex-start}.expression-label{color:var(--ivory);font:1.1rem var(--font-display);margin:.5rem 0 1.2rem}.die-results{display:flex;justify-content:center;flex-wrap:wrap;gap:.5rem;min-height:48px}.die-face{width:42px;height:42px;display:grid;place-items:center;border:1px solid rgba(180,154,96,.55);background:radial-gradient(circle,rgba(180,154,96,.16),rgba(130,61,66,.09));color:var(--ivory);font:1rem var(--font-display);animation:die-roll .4s ease-out both}.die-face.discarded,.history-faces .discarded{text-decoration:line-through;opacity:.48}.calculation{color:var(--text-muted);font-size:.8rem;margin:.8rem 0 0}.total-block{margin-top:auto;padding-top:1rem;display:grid;justify-items:center}.total-block small{color:var(--bronze);font-size:.57rem;letter-spacing:.2em}.total-block strong{color:var(--ivory);font:500 clamp(3rem,6vw,4.4rem)/1 var(--font-display)}.empty-result{min-height:100%;display:grid;align-content:center;justify-items:center;color:var(--text-faint)}.empty-result span{color:var(--bronze);font-size:2.5rem}.empty-result p{font:italic .9rem var(--font-display)}.history-section{border-top:1px solid var(--line);padding-top:1.4rem}.history-heading{display:flex;justify-content:space-between;align-items:end;gap:1rem}.history-heading h2{margin-bottom:0}.clear-button{color:var(--text-muted);background:transparent;border-color:var(--line);padding:.55rem .7rem}.history-empty{color:var(--text-faint);font-size:.78rem;padding:1rem 0}.history-list{list-style:none;padding:0;margin:.85rem 0 0;border-top:1px solid var(--line)}.history-entry{display:grid;grid-template-columns:minmax(130px,1fr) auto auto;align-items:center;gap:1rem;border-bottom:1px solid var(--line);padding:.72rem .2rem}.history-entry>div:first-child{display:grid;gap:.25rem}.history-entry>div:first-child strong{color:var(--ivory);font:.87rem var(--font-display)}.history-entry small{color:var(--text-faint);font-size:.65rem}.history-faces{display:flex;gap:.3rem;color:var(--text-muted);font-size:.72rem}.history-total{color:var(--bronze);font:1.1rem var(--font-display);min-width:2rem;text-align:right}@media(max-width:760px){.dice-layout{grid-template-columns:1fr}.result-card{min-height:250px}.empty-result{min-height:180px}}@media(max-width:520px){.roller-panel,.result-card,.empty-result{padding:1rem}.die-options{grid-template-columns:repeat(4,minmax(0,1fr))}.history-entry{grid-template-columns:minmax(100px,1fr) auto;gap:.55rem}.history-faces{grid-row:2;grid-column:1}.history-total{grid-column:2;grid-row:1/span 2}}@media(prefers-reduced-motion:reduce){.die-face,.result-card{animation:none}}@keyframes die-roll{from{opacity:0;transform:translateY(-8px) rotate(-7deg)}to{opacity:1;transform:none}}@keyframes reveal-result{from{opacity:.6}to{opacity:1}}`,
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
