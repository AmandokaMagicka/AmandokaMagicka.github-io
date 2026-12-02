import { TestBed } from '@angular/core/testing';
import { DicePage } from './dice-page';
import { DiceHistoryService } from '../../core/dice/dice-history.service';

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
    expect(page.isSingleD20).toBe(true);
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

  it('blocks invalid expressions without adding history and normalizes hidden modes', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.expressionChanged('1d7');
    page.roll();
    expect(page.lastRoll).toBeNull();
    expect(page.history).toHaveLength(0);
    page.expressionChanged('1d20');
    page.setMode('advantage');
    page.expressionChanged('2d20');
    expect(page.mode).toBe('normal');
  });

  it('uses advantage independently of a positive modifier', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.expressionChanged('1d20+3');
    page.setMode('advantage');
    const samples = [0.3, 0.75];
    vi.spyOn(Math, 'random').mockImplementation(() => samples.shift() ?? 0);
    page.roll();
    expect(page.lastRoll?.rolls).toEqual([7, 16]);
    expect(page.lastRoll?.kept).toEqual([16]);
    expect(page.lastRoll?.total).toBe(19);
    vi.restoreAllMocks();
  });
});
