import { DatePipe } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DiceHistoryEntry, DiceHistoryService } from '../../core/dice/dice-history.service';
import { DiceRollError, DiceRollResult, DIE_SIDES, DieSides, RollMode, rollDiceExpression } from '../../../engine/dice/dice-engine';

@Component({
  selector: 'app-dice-page',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <section class="dice-page">
      <header class="page-heading">
        <p class="eyebrow">FERRAMENTAS DE JORNADA</p>
        <h1>Dados &amp; rolagens</h1>
        <p>Role dados poliédricos, ajuste o resultado e acompanhe suas jogadas neste dispositivo.</p>
      </header>

      <div class="dice-layout">
        <section class="roller-panel" aria-labelledby="roller-title">
          <p class="eyebrow">ROLAGEM RÁPIDA</p>
          <h2 id="roller-title">Monte sua rolagem</h2>
          <form (ngSubmit)="rollSelected()" novalidate>
            <div class="control-grid">
              <label>Tipo de dado
                <select name="sides" [(ngModel)]="sides" (ngModelChange)="normalizeMode()">
                  @for (side of dieSides; track side) { <option [ngValue]="side">D{{ side }}</option> }
                </select>
              </label>
              <label>Quantidade
                <input type="number" name="count" [(ngModel)]="count" min="1" max="100" step="1" (ngModelChange)="normalizeMode()" />
              </label>
              <label class="modifier-field">Modificador
                <input type="number" name="modifier" [(ngModel)]="modifier" min="-1000000" max="1000000" step="1" />
              </label>
            </div>

            <fieldset>
              <legend>Modo de teste</legend>
              <div class="mode-options">
                <label><input type="radio" name="mode" value="normal" [(ngModel)]="mode" /> Normal</label>
                <label [class.unavailable]="sides !== 20 || count !== 1"><input type="radio" name="mode" value="advantage" [(ngModel)]="mode" [disabled]="sides !== 20 || count !== 1" /> Vantagem</label>
                <label [class.unavailable]="sides !== 20 || count !== 1"><input type="radio" name="mode" value="disadvantage" [(ngModel)]="mode" [disabled]="sides !== 20 || count !== 1" /> Desvantagem</label>
              </div>
              @if (sides !== 20 || count !== 1) { <small class="hint">Vantagem e desvantagem estão disponíveis para um teste com 1d20.</small> }
            </fieldset>
            <button class="primary-button" type="submit">Rolar dados <span aria-hidden="true">↗</span></button>
          </form>

          <div class="expression-divider"><span>OU USE UMA EXPRESSÃO</span></div>
          <form class="expression-form" (ngSubmit)="rollExpression()" novalidate>
            <label for="dice-expression">Expressão de dados</label>
            <div class="expression-input-row">
              <input id="dice-expression" name="expression" [(ngModel)]="expression" placeholder="2d6+3" autocomplete="off" />
              <button class="secondary-button" type="submit">Rolar</button>
            </div>
            <small class="hint">Exemplos: 2d6+3, 1d20-2, 4d8</small>
          </form>
          @if (errorMessage) { <p class="error-message" role="alert">{{ errorMessage }}</p> }
        </section>

        <section class="outcome-column" aria-live="polite" aria-label="Resultado da rolagem">
          @if (lastRoll) {
            <article class="result-card">
              <p class="eyebrow">RESULTADO DA ROLAGEM</p>
              <p class="expression-label">{{ lastRoll.expression }}{{ modeLabel(lastRoll.mode) }}</p>
              <div class="die-results">
                @for (face of lastRoll.rolls; track resultSequence + '-' + $index) {
                  <span class="die-face" [class.discarded]="!isKept(lastRoll, $index)" [attr.aria-label]="'Resultado ' + face">{{ face }}</span>
                }
              </div>
              @if (lastRoll.rolls.length !== lastRoll.kept.length) { <small class="hint">O dado riscado não foi usado no total.</small> }
              @if (lastRoll.modifier !== 0) { <p class="calculation">{{ lastRoll.kept.join(' + ') }} {{ lastRoll.modifier > 0 ? '+' : '−' }} {{ abs(lastRoll.modifier) }}</p> }
              <div class="total-block"><small>TOTAL</small><strong>{{ lastRoll.total }}</strong></div>
              @if (lastRoll.naturalResult !== null) { <p class="natural-note">Face natural do d20: {{ lastRoll.naturalResult }}</p> }
            </article>
          } @else {
            <div class="empty-result"><span aria-hidden="true">◈</span><p>Seu resultado aparecerá aqui.</p></div>
          }
        </section>
      </div>

      <section class="history-section" aria-labelledby="history-title">
        <div class="history-heading">
          <div><p class="eyebrow">REGISTRO LOCAL</p><h2 id="history-title">Histórico de rolagens</h2></div>
          @if (history.length > 0) { <button class="clear-button" type="button" (click)="clearHistory()">Limpar histórico</button> }
        </div>
        @if (history.length === 0) {
          <p class="history-empty">Nenhuma rolagem registrada ainda.</p>
        } @else {
          <ol class="history-list">
            @for (entry of history; track entry.createdAt + '-' + $index) {
              <li class="history-entry">
                <div><strong>{{ entry.result.expression }}</strong><small>{{ modeLabel(entry.result.mode) }} · {{ entry.createdAt | date:'dd/MM/yyyy HH:mm' }}</small></div>
                <div class="history-faces" [attr.aria-label]="'Dados: ' + entry.result.rolls.join(', ')">
                  @for (face of entry.result.rolls; track $index) { <span [class.discarded]="!isKept(entry.result, $index)">{{ face }}</span> }
                </div>
                <strong class="history-total">{{ entry.result.total }}</strong>
              </li>
            }
          </ol>
        }
      </section>
    </section>
  `,
  styles: ':host{display:block}',
})
export class DicePage {
  readonly dieSides = DIE_SIDES;
  sides: DieSides = 20;
  count = 1;
  modifier = 0;
  mode: RollMode = 'normal';
  expression = '';
  lastRoll: DiceRollResult | null = null;
  errorMessage = '';
  resultSequence = 0;

  constructor(private readonly diceHistory: DiceHistoryService) {}

  get history(): DiceHistoryEntry[] { return this.diceHistory.history; }

  rollSelected(): void {
    const modifier = this.modifier;
    const expression = `${this.count}d${this.sides}${modifier > 0 ? `+${modifier}` : modifier < 0 ? modifier : ''}`;
    this.executeRoll(expression, this.mode);
  }

  rollExpression(): void {
    this.executeRoll(this.expression, this.mode);
  }

  clearHistory(): void { this.diceHistory.clear(); }
  normalizeMode(): void {
    if ((this.sides !== 20 || this.count !== 1) && this.mode !== 'normal') this.mode = 'normal';
  }
  abs(value: number): number { return Math.abs(value); }
  modeLabel(mode: RollMode): string {
    return mode === 'advantage' ? ' · Vantagem' : mode === 'disadvantage' ? ' · Desvantagem' : '';
  }
  isKept(result: DiceRollResult, index: number): boolean {
    if (result.rolls.length === result.kept.length) return true;
    return result.rolls[index] === result.kept[0] && result.rolls.indexOf(result.kept[0]) === index;
  }

  private executeRoll(expression: string, mode: RollMode): void {
    try {
      const result = rollDiceExpression(expression, mode);
      this.lastRoll = result;
      this.diceHistory.add(result);
      this.resultSequence += 1;
      this.errorMessage = '';
    } catch (error) {
      this.errorMessage = error instanceof DiceRollError ? error.message : 'Não foi possível realizar a rolagem.';
    }
  }
}
