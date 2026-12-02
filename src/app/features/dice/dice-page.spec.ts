import { TestBed } from '@angular/core/testing';
import { DicePage } from './dice-page';
import { DiceHistoryService } from '../../core/dice/dice-history.service';
import { DIE_SIDES } from '../../../engine/dice/dice-engine';

describe('DicePage', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({ imports: [DicePage] }).compileComponents();
  });

  it('synchronizes visual controls and expression without rolling on selection', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.selectSides(6);
    expect(page.expression).toBe('1d6');
    expect(page.lastRoll).toBeNull();
    page.adjustCount(1);
    expect(page.expression).toBe('2d6');
    page.adjustModifier(3);
    expect(page.expression).toBe('2d6+3');
  });

  it('keeps exactly one effective modifier when adjusting a parsed expression', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.expressionChanged('2d6+3');
    page.adjustModifier(-5);
    expect(page.expression).toBe('2d6-2');
    expect(page.modifier).toBe(-2);
    page.adjustModifier(2);
    expect(page.expression).toBe('2d6');
  });

  it('updates controls from a valid expression and preserves incomplete text', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.expressionChanged('4d8-2');
    expect([page.sides, page.count, page.modifier]).toEqual([8, 4, -2]);
    page.expressionChanged('1d20+5');
    expect(page.mode).toBe('normal');
    expect(page.modifier).toBe(5);
    page.expressionChanged('1d20+');
    expect(page.expression).toBe('1d20+');
    expect(page.canRoll).toBe(false);
  });

  it('rolls through the single action and stores exact calculation in history', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.expressionChanged('2d6+3');
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    page.roll();
    expect(page.lastRoll?.expression).toBe('2d6+3');
    expect(page.lastRoll?.rolls).toEqual([4, 4]);
    expect(page.lastRoll?.total).toBe(11);
    expect(TestBed.inject(DiceHistoryService).history).toHaveLength(1);
    vi.restoreAllMocks();
  });

  it('blocks invalid expressions without adding history and preserves the chosen mode', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.expressionChanged('1d7');
    page.roll();
    expect(page.lastRoll).toBeNull();
    expect(page.history).toHaveLength(0);
    page.expressionChanged('2d6');
    page.setMode('advantage');
    for (const sides of DIE_SIDES) {
      page.selectSides(sides);
      expect(page.mode).toBe('advantage');
      expect(page.expression).toBe(`2d${sides}`);
    }
    page.adjustCount(1);
    expect(page.mode).toBe('advantage');
    expect(page.expression).toBe('3d100');
  });

  it('uses advantage for multiple dice and applies a positive modifier once', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.expressionChanged('2d6+3');
    page.setMode('advantage');
    expect(page.countDescription).toContain('dois conjuntos de 2 dados de 6 faces');
    expect(page.modifierDescription).toContain('Após escolher o conjunto');
    expect(page.preview).toContain('escolher a maior soma');
    const samples = [0.5, 0.25, 0.75, 0.5];
    vi.spyOn(Math, 'random').mockImplementation(() => samples.shift() ?? 0);
    page.roll();
    expect(page.lastRoll?.rolls).toEqual([4, 2, 5, 4]);
    expect(page.lastRoll?.kept).toEqual([5, 4]);
    expect(page.lastRoll?.total).toBe(12);
    expect(page.history[0].result.mode).toBe('advantage');
    vi.restoreAllMocks();
  });

  it('uses disadvantage for multiple dice and applies a negative modifier once', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.expressionChanged('2d6-2');
    page.setMode('disadvantage');
    const samples = [0.9, 0.8, 0, 0.1];
    vi.spyOn(Math, 'random').mockImplementation(() => samples.shift() ?? 0);
    page.roll();
    expect(page.lastRoll?.kept).toEqual([1, 1]);
    expect(page.lastRoll?.total).toBe(0);
    expect(page.isKept(page.lastRoll!, 0)).toBe(false);
    expect(page.isKept(page.lastRoll!, 2)).toBe(true);
    vi.restoreAllMocks();
  });

  it('forces normal d20 and requires an explicit target in rule contexts', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.setMode('advantage');
    page.setContext('check');
    expect(page.expression).toBe('1d20');
    expect(page.mode).toBe('normal');
    expect(page.canRoll).toBe(false);
    page.target = 15;
    expect(page.canRoll).toBe(true);
    page.setContext('attack');
    expect(page.target).toBe(15);
    expect(page.canRoll).toBe(true);
  });

  it('classifies natural 1 and 20 only as automatic attack outcomes', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.setContext('attack');
    page.target = 25;
    vi.spyOn(Math, 'random').mockReturnValue(0.99999);
    page.roll();
    expect(page.lastRoll?.naturalResult).toBe(20);
    expect(page.outcome).toBe('Acerto crítico');
    vi.restoreAllMocks();

    const second = TestBed.createComponent(DicePage).componentInstance;
    second.setContext('attack');
    second.target = 2;
    vi.spyOn(Math, 'random').mockReturnValue(0);
    second.roll();
    expect(second.outcome).toBe('Erro automático');
    vi.restoreAllMocks();
  });

  it('does not make natural 1 or 20 automatic outcomes on checks', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.setContext('check');
    page.target = 21;
    vi.spyOn(Math, 'random').mockReturnValue(0.99999);
    page.roll();
    expect(page.outcome).toBe('Falha');
    vi.restoreAllMocks();

    const second = TestBed.createComponent(DicePage).componentInstance;
    second.setContext('save');
    second.target = 1;
    vi.spyOn(Math, 'random').mockReturnValue(0);
    second.roll();
    expect(second.outcome).toBe('Sucesso');
    vi.restoreAllMocks();
  });

  it('supports an instant result and reviewing a prior history entry', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.instantRoll();
    expect(page.rolling).toBe(false);
    const prior = page.history[0];
    page.lastRoll = null;
    page.showHistory(prior);
    expect(page.lastRoll).toBe(prior.result);
    expect(page.selectedHistory).toBe(prior);
  });

  it('hides the idle message while an instant result is on the table', () => {
    const fixture = TestBed.createComponent(DicePage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.scene-note')).not.toBeNull();

    fixture.componentInstance.instantRoll();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.scene-note')).toBeNull();

    fixture.componentInstance.clearTable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.scene-note')).not.toBeNull();
  });

  it('clears the table result while keeping the local roll history', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.instantRoll();
    expect(page.lastRoll).not.toBeNull();
    expect(page.history).toHaveLength(1);
    page.clearTable();
    expect(page.lastRoll).toBeNull();
    expect(page.history).toHaveLength(1);
  });

  it('restores the context and explicit target when reviewing a historical result', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.setContext('attack');
    page.target = 19;
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    page.roll();
    const entry = page.history[0];
    expect(entry.context).toBe('attack');
    expect(entry.target).toBe(19);
    page.setContext('free');
    page.showHistory(entry);
    expect(page.context).toBe('attack');
    expect(page.target).toBe(19);
    expect(page.outcome).toBe('Erro');
    vi.restoreAllMocks();
  });
});
