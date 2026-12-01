import { TestBed } from '@angular/core/testing';
import { DicePage } from './dice-page';
import { DiceHistoryService } from '../../core/dice/dice-history.service';

describe('DicePage', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({ imports: [DicePage] }).compileComponents();
  });

  it('rolls selected dice and stores the result in local history', () => {
    const fixture = TestBed.createComponent(DicePage);
    const page = fixture.componentInstance;
    page.sides = 6;
    page.count = 2;
    page.modifier = 3;
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    page.rollSelected();
    expect(page.lastRoll?.expression).toBe('2d6+3');
    expect(page.lastRoll?.total).toBe(11);
    expect(TestBed.inject(DiceHistoryService).history).toHaveLength(1);
    vi.restoreAllMocks();
  });

  it('shows invalid expression feedback without recording a result', () => {
    const fixture = TestBed.createComponent(DicePage);
    const page = fixture.componentInstance;
    page.expression = '1d7';
    page.rollExpression();
    expect(page.errorMessage).toContain('Expressão inválida');
    expect(page.lastRoll).toBeNull();
    expect(page.history).toHaveLength(0);
  });

  it('returns to normal mode when the selected dice no longer form a single d20 test', () => {
    const page = TestBed.createComponent(DicePage).componentInstance;
    page.mode = 'advantage';
    page.sides = 8;
    page.normalizeMode();
    expect(page.mode).toBe('normal');
  });
});
