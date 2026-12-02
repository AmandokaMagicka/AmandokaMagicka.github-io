import { DatePipe } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DiceHistoryEntry, DiceHistoryService } from '../../core/dice/dice-history.service';
import { DiceRollError, DiceRollResult, DIE_SIDES, DieSides, MAX_DICE_PER_ROLL, MAX_MODIFIER_ABSOLUTE_VALUE, normalizeDiceExpression, ParsedDiceExpression, parseDiceExpression, RollMode, rollDiceExpression } from '../../../engine/dice/dice-engine';

type RollContext = 'free' | 'check' | 'save' | 'attack';

@Component({
  selector: 'app-dice-page', standalone: true, imports: [DatePipe, FormsModule],
  template: `
    <section class="dice-page">
      <header class="page-heading"><p class="eyebrow">FERRAMENTAS DE JORNADA</p><h1>Dados &amp; rolagens</h1><p>Prepare a jogada, lance os dados na mesa arcana e confira cada etapa do cálculo.</p></header>
      <div class="dice-layout">
        <section class="roller-panel" aria-labelledby="roller-title"><p class="eyebrow">PREPARE A JOGADA</p><h2 id="roller-title">Configuração</h2>
          <form (ngSubmit)="roll()" novalidate>
            <label class="field-title" for="context">Contexto</label><select id="context" name="context" [ngModel]="context" (ngModelChange)="setContext($event)"><option value="free">Rolagem livre</option><option value="check">Teste de atributo</option><option value="save">Teste de resistência</option><option value="attack">Jogada de ataque</option></select>
            @if (context !== 'free') { <label class="field-title" for="target">{{ context === 'attack' ? 'Classe de Armadura (CA)' : 'Classe de Dificuldade (CD)' }}</label><input id="target" name="target" type="number" step="1" [(ngModel)]="target" placeholder="Informe o valor"/> }
            <fieldset [disabled]="context !== 'free'"><legend>Tipo de dado</legend><div class="die-options">@for (side of dieSides; track side) { <button type="button" class="die-choice" [class.selected]="sides === side" [attr.aria-pressed]="sides === side" (click)="selectSides(side)"><svg viewBox="0 0 48 48" aria-hidden="true" class="choice-shape"><use [attr.href]="'#shape-' + side"/></svg><span>D{{ side }}</span></button> }</div></fieldset>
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
          <div class="table-head"><span>✦ MESA ARCANA ✦</span><button type="button" class="utility-button" (click)="toggleFullscreen()">⛶</button></div>
          <div class="arcane-ring" aria-hidden="true"><span class="orbit orbit-one"></span><span class="orbit orbit-two"></span><span class="star star-one">✧</span><span class="star star-two">✦</span>
            @if (lastRoll) { <div class="dice-tray">@for (face of lastRoll.rolls; track resultSequence + '-' + $index) { @if (lastRoll.mode !== 'normal' && $index === lastRoll.count) { <span class="set-divider">·</span> }<div class="arcane-die" [class.discarded]="!isKept(lastRoll, $index)" [class.tumbling]="rolling && animationsEnabled"><svg viewBox="0 0 100 100" class="die-svg" aria-hidden="true"><use [attr.href]="'#shape-' + lastRoll.sides"/><text x="50" y="56" text-anchor="middle" class="face-value">{{ face }}</text></svg></div> }</div> }
            @else { <div class="dice-tray idle-dice"><div class="arcane-die"><svg viewBox="0 0 100 100" class="die-svg" aria-hidden="true"><use [attr.href]="'#shape-' + sides"/><text x="50" y="56" text-anchor="middle" class="face-value">{{ sides === 100 ? 'd%' : 'd' + sides }}</text></svg></div><p>Os seus dados aguardam o chamado.</p></div> }
          </div>
          @if (lastRoll) { <article class="result-card"><div class="result-title"><span class="eyebrow">{{ lastRoll.expression }} · {{ lastRoll.mode === 'normal' ? 'Normal' : lastRoll.mode === 'advantage' ? 'Vantagem' : 'Desvantagem' }}</span>@if (outcome) { <strong class="outcome-label">{{ outcome }}</strong> }@else if (lastRoll.naturalResult) { <strong class="outcome-label">Natural {{ lastRoll.naturalResult }}</strong> }</div>
            <div class="math-row"><span>Dados usados</span><strong>{{ lastRoll.kept.join(' + ') }} = {{ lastRoll.kept.reduce(sum, 0) }}</strong></div>
            @if (lastRoll.mode !== 'normal') { <div class="math-row"><span>Conjunto descartado</span><strong>{{ discardedFaces(lastRoll).join(' + ') }} = {{ discardedFaces(lastRoll).reduce(sum, 0) }}</strong></div> }
            <div class="math-row"><span>Modificador</span><strong>{{ signed(lastRoll.modifier) }}</strong></div><div class="total-block"><small>RESULTADO FINAL</small><strong>{{ lastRoll.total }}</strong></div>
          </article> } @else { <p class="table-prompt">A expressão e o resultado surgirão aqui.</p> }
        </section>
      </div>
      <section class="history-section"><div class="history-heading"><div><p class="eyebrow">REGISTRO LOCAL</p><h2>Histórico de rolagens</h2></div>@if (history.length) { <button class="utility-button" type="button" (click)="clearHistory()">Limpar</button> }</div>
        @if (!history.length) { <p class="history-empty">Nenhuma rolagem registrada ainda.</p> } @else { <ol class="history-list">@for (entry of history; track entry.createdAt + '-' + $index) { <li><button class="history-entry" type="button" [class.history-selected]="selectedHistory === entry" (click)="showHistory(entry)"><span><strong>{{ entry.result.expression }}</strong><small>{{ modeName(entry.result.mode) }} · {{ entry.createdAt | date:'dd/MM/yyyy HH:mm' }}</small></span><span class="history-faces">{{ entry.result.rolls.join(' · ') }}</span><strong class="history-total">{{ entry.result.total }}</strong></button></li> }</ol> }</section>
      <svg class="shape-definitions" aria-hidden="true"><defs>
        <symbol id="shape-4" viewBox="0 0 100 100"><path d="M50 7 94 84 6 84Z M50 7 50 58M6 84 50 58 94 84"/></symbol>
        <symbol id="shape-6" viewBox="0 0 100 100"><path d="m27 8 58 14 7 58-55 13L9 65 10 25Z M10 25l47 13 28-16M57 38l-20 55M57 38l35 42M10 25l27 42 55 13M37 67l-28-2"/></symbol>
        <symbol id="shape-8" viewBox="0 0 100 100"><path d="m50 5 43 45-43 45L7 50ZM50 5 35 50l15 45 15-45ZM7 50l43 0 43 0"/></symbol>
        <symbol id="shape-10" viewBox="0 0 100 100"><path d="m50 5 38 21-8 48-30 21-30-21-8-48ZM50 5l-6 43 36 26M50 5l6 43-36 26M12 26l44 22 32-22M20 74l36-26 24 26"/></symbol>
        <symbol id="shape-12" viewBox="0 0 100 100"><path d="m50 5 31 13 16 31-16 32-31 14-31-14L3 49l16-31ZM50 5v27l31-14M50 32l31 17 16 0M50 32 19 18 3 49l47 0 31 32-31 14V49L19 81M50 32 19 81"/></symbol>
        <symbol id="shape-20" viewBox="0 0 100 100"><path d="m50 5 43 32-16 51H23L7 37ZM50 5 35 37 7 37m43-32 15 32 28 0M35 37l15 31 15-31m-58 0 28 31-12 20m58-51L65 68l12 20m-42-51L23 88h54L65 68m-30-31h30L50 5M35 37h30L50 68Z"/></symbol>
        <symbol id="shape-100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="43"/><path d="M50 7v86M7 50h86M20 20l60 60m0-60L20 80M29 10l21 40 21-40M29 90l21-40 21 40"/></symbol>
      </defs></svg>
    </section>
  `,
})
export class DicePage {
  readonly dieSides = DIE_SIDES; readonly maxDice = MAX_DICE_PER_ROLL; readonly maxModifier = MAX_MODIFIER_ABSOLUTE_VALUE;
  sides: DieSides = 20; count = 1; modifier = 0; countInput: number | null = 1; modifierInput: number | null = 0; mode: RollMode = 'normal'; context: RollContext = 'free'; target: number | null = null;
  expression = '1d20'; parsed: ParsedDiceExpression | null = parseDiceExpression(this.expression); lastRoll: DiceRollResult | null = null; errorMessage = ''; resultSequence = 0; rolling = false; animationsEnabled = true; soundEnabled = false; volume = 0.35; fullscreen = false; selectedHistory: DiceHistoryEntry | null = null;
  private rollTimer: ReturnType<typeof setTimeout> | null = null;
  constructor(private readonly diceHistory: DiceHistoryService) {}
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
    try { const result = rollDiceExpression(this.expression, this.context === 'free' ? this.mode : 'normal'); this.lastRoll = result; this.diceHistory.add(result, this.context, this.context === 'free' ? null : Number(this.target)); this.selectedHistory = null; this.resultSequence++; this.errorMessage = ''; this.rolling = this.animationsEnabled && !instant && !window.matchMedia('(prefers-reduced-motion: reduce)').matches; if (this.soundEnabled && !instant) this.playDiceSound();
      if (this.rollTimer) clearTimeout(this.rollTimer); if (this.rolling) this.rollTimer = setTimeout(() => { this.rolling = false; this.rollTimer = null; }, 900);
    } catch (error) { this.errorMessage = error instanceof DiceRollError ? error.message : 'Não foi possível realizar a rolagem.'; }
  }
  private playDiceSound(): void { try { const AudioContextType = window.AudioContext; const audio = new AudioContextType(); const oscillator = audio.createOscillator(); const gain = audio.createGain(); oscillator.type = 'triangle'; oscillator.frequency.setValueAtTime(180, audio.currentTime); oscillator.frequency.exponentialRampToValueAtTime(65, audio.currentTime + 0.28); gain.gain.setValueAtTime(Math.max(0.001, this.volume * 0.08), audio.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.3); oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + 0.3); oscillator.onended = () => void audio.close(); } catch { /* áudio indisponível no navegador */ } }
  async toggleFullscreen(): Promise<void> { try { if (!document.fullscreenElement) { await document.querySelector('.table-panel')?.requestFullscreen(); this.fullscreen = true; } else { await document.exitFullscreen(); this.fullscreen = false; } } catch { this.fullscreen = false; } }
  showHistory(entry: DiceHistoryEntry): void { this.lastRoll = entry.result; this.context = entry.context ?? 'free'; this.target = entry.target ?? null; this.selectedHistory = entry; this.resultSequence++; this.rolling = false; if (this.rollTimer) clearTimeout(this.rollTimer); }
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
