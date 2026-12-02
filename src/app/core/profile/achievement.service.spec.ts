import { TestBed } from '@angular/core/testing';
import { AchievementService } from './achievement.service';
import { LocalStorageService } from '../storage/local-storage.service';

describe('AchievementService', () => {
  beforeEach(() => { localStorage.clear(); TestBed.configureTestingModule({}); });

  it('does not unlock anything without a recognized legitimate game event', () => {
    const service = TestBed.inject(AchievementService);
    expect(service.processEvent({ id: 'dice-only', type: 'dice.natural-20', campaignId: '', occurredAt: new Date().toISOString() })).toEqual([]);
    expect(service.unlocked).toEqual([]);
  });

  it('processes campaign events once and persists an unlocked record', () => {
    const service = TestBed.inject(AchievementService);
    const event = { id: 'event-1', type: 'campaign.started-with-first-character', campaignId: 'campaign-1', occurredAt: '2026-01-01T00:00:00.000Z' };
    expect(service.processEvent(event)).toHaveLength(1);
    expect(service.processEvent(event)).toEqual([]);
    expect(service.processEvent({ ...event, id: 'event-2', type: 'enemy.defeated' })).toHaveLength(1);
    expect(service.unlocked.some((item) => item.achievementId === 'blood-on-blade')).toBe(true);
    expect(service.gameStats.campaignsStarted).toBe(1);
    expect(service.gameStats.charactersCreated).toBe(1);
    expect(TestBed.inject(LocalStorageService).get('amandoka-magicka.legacy')).toBeTruthy();
  });

  it('unlocks platform-time milestones exactly once at measured thresholds', () => {
    const service = TestBed.inject(AchievementService);
    expect(service.processPlatformTime(10 * 60_000 - 1, '2026-01-01T00:00:00.000Z')).toEqual([]);
    expect(service.processPlatformTime(10 * 60_000, '2026-01-01T00:00:00.000Z').map((item) => item.id)).toEqual(['platform-newcomer']);
    expect(service.processPlatformTime(11 * 60_000, '2026-01-01T00:01:00.000Z')).toEqual([]);
    expect(service.unlocked.filter((item) => item.achievementId === 'platform-newcomer')).toHaveLength(1);
  });
});
