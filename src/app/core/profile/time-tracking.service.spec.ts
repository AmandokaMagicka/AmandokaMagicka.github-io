import { TestBed } from '@angular/core/testing';
import { LocalStorageService } from '../storage/local-storage.service';
import { AchievementService } from './achievement.service';
import { LegacyAudioService } from './legacy-audio.service';
import { LegacyNotificationService } from './legacy-notification.service';
import { TabLeaseCoordinator, TimeTrackingClock, TimeTrackingService, TIME_TRACKING_CLOCK, VisibleTimeAccumulator } from './time-tracking.service';
import { LocalAccountService } from './local-account.service';

describe('VisibleTimeAccumulator', () => {
  it('counts only visible elected-tab intervals and caps delayed checkpoints', () => {
    const timer = new VisibleTimeAccumulator(0);
    expect(timer.checkpoint(1000, true, true)).toBe(1000);
    expect(timer.checkpoint(2000, true, false)).toBe(0);
    expect(timer.checkpoint(3000, false, true)).toBe(0);
    expect(timer.checkpoint(10_000, true, true)).toBe(1500);
    expect(timer.totalMs).toBe(2500);
  });
  it('does not count backward clock movement or hidden periods after checkpoint reset', () => {
    const timer = new VisibleTimeAccumulator(5000);
    expect(timer.checkpoint(4000, true, true)).toBe(0);
    timer.resetCheckpoint(20_000);
    expect(timer.checkpoint(21_000, true, true)).toBe(1000);
  });
});

describe('TabLeaseCoordinator', () => {
  beforeEach(() => localStorage.clear());
  it('elects only one visible tab owner, supports release and expires abandoned leases', () => {
    const first = new TabLeaseCoordinator(localStorage, 'first', 2500, 'test-lease');
    const second = new TabLeaseCoordinator(localStorage, 'second', 2500, 'test-lease');
    expect(first.claim(1000)).toBe(true);
    expect(second.claim(1500)).toBe(false);
    first.release();
    expect(second.claim(1600)).toBe(true);
    expect(first.claim(4200)).toBe(true);
  });
});

describe('TimeTrackingService', () => {
  let now: number;
  let clock: TimeTrackingClock;
  let oldVisibility: PropertyDescriptor | undefined;
  beforeEach(async () => {
    localStorage.clear(); now = 1_000_000;
    clock = { now: () => now, every: () => 1 as ReturnType<typeof setInterval>, cancel: () => undefined };
    oldVisibility = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    TestBed.configureTestingModule({ providers: [{ provide: TIME_TRACKING_CLOCK, useValue: clock }] });
    await TestBed.inject(LocalAccountService).register('Morgana', 'a long test passphrase');
  });
  afterEach(() => {
    if (oldVisibility) Object.defineProperty(document, 'visibilityState', oldVisibility);
    else Reflect.deleteProperty(document, 'visibilityState');
    TestBed.resetTestingModule();
  });

  it('persists visible time, prevents double counting across tabs, and starts a fresh session without retroactive time', () => {
    const storage = TestBed.inject(LocalStorageService);
    const achievements = TestBed.inject(AchievementService);
    const audio = TestBed.inject(LegacyAudioService);
    const notifications = TestBed.inject(LegacyNotificationService);
    const accounts = TestBed.inject(LocalAccountService);
    const first = new TimeTrackingService(storage, achievements, audio, notifications, accounts, clock, document);
    const second = new TimeTrackingService(storage, achievements, audio, notifications, accounts, clock, document);
    now += 1000; first.checkpoint(now); second.checkpoint(now);
    now += 1000; first.checkpoint(now); second.checkpoint(now);
    expect(first.stats().platformMs).toBe(2000);
    expect(second.stats().platformMs).toBe(2000);
    const persisted = storage.get<{ platformMs: number }>('amandoka-magicka.time-tracking.morgana');
    expect(persisted?.platformMs).toBe(2000);
    now += 60 * 60_000;
    const nextSession = new TimeTrackingService(storage, achievements, audio, notifications, accounts, clock, document);
    expect(nextSession.stats().platformMs).toBe(2000);
    expect(nextSession.stats().currentSessionMs).toBe(0);
    first.ngOnDestroy(); second.ngOnDestroy(); nextSession.ngOnDestroy();
  });

  it('excludes hidden time and identifies prolonged inactivity', () => {
    const time = TestBed.inject(TimeTrackingService);
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    now += 1000; time.checkpoint(now);
    expect(time.stats().platformMs).toBe(0);
    now += 6 * 60_000;
    expect(time.isIdle).toBe(true);
    document.dispatchEvent(new Event('keydown'));
    expect(time.isIdle).toBe(false);
    time.ngOnDestroy();
  });

  it('stops and resumes accumulation on Page Visibility changes without counting the hidden gap', () => {
    let visibility: DocumentVisibilityState = 'visible';
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    const time = TestBed.inject(TimeTrackingService);
    now += 1000; time.checkpoint(now);
    visibility = 'hidden'; document.dispatchEvent(new Event('visibilitychange'));
    now += 10_000; time.checkpoint(now);
    visibility = 'visible'; document.dispatchEvent(new Event('visibilitychange'));
    now += 1000; time.checkpoint(now);
    expect(time.stats().platformMs).toBe(2000);
    time.ngOnDestroy();
  });

  it('emits the threshold notification and rarity audio only on a new measured unlock', () => {
    const storage = TestBed.inject(LocalStorageService);
    storage.set('amandoka-magicka.time-tracking.morgana', { schemaVersion: 1, platformMs: 599_000, lastAccessAt: new Date(now - 599_000).toISOString() });
    const audio = TestBed.inject(LegacyAudioService);
    const play = vi.spyOn(audio, 'playRarity');
    const time = TestBed.inject(TimeTrackingService);
    now += 1000; time.checkpoint(now);
    expect(TestBed.inject(AchievementService).unlocked.map((item) => item.achievementId)).toContain('platform-newcomer');
    expect(TestBed.inject(LegacyNotificationService).current()?.definition.id).toBe('platform-newcomer');
    expect(play).toHaveBeenCalledOnce();
    time.checkpoint(now + 1000);
    expect(play).toHaveBeenCalledOnce();
    time.ngOnDestroy();
  });

  it('does not count, persist, or unlock time for visitors', async () => {
    const accounts = TestBed.inject(LocalAccountService); accounts.signOut();
    const time = TestBed.inject(TimeTrackingService);
    now += 11 * 60_000; time.checkpoint(now);
    expect(time.stats().platformMs).toBe(0);
    expect(TestBed.inject(AchievementService).unlocked).toEqual([]);
    expect(TestBed.inject(LocalStorageService).get('amandoka-magicka.time-tracking.morgana')).toBeNull();
    time.ngOnDestroy();
  });

  it('starts at successful login without retroactive guest time, then stops and preserves the account total on logout', async () => {
    const accounts = TestBed.inject(LocalAccountService);
    accounts.signOut();
    const time = TestBed.inject(TimeTrackingService);
    now += 11 * 60_000; time.checkpoint(now);
    await accounts.login('Morgana', 'a long test passphrase');
    now += 1000; time.checkpoint(now);
    expect(time.stats().platformMs).toBe(1000);
    time.endSession(); accounts.signOut();
    const persisted = TestBed.inject(LocalStorageService).get<{ platformMs: number }>('amandoka-magicka.time-tracking.morgana');
    expect(persisted?.platformMs).toBe(1000);
    now += 11 * 60_000; time.checkpoint(now);
    expect(time.stats().platformMs).toBe(0);
    time.ngOnDestroy();
  });

  it('isolates time and achievement progress when switching local accounts', async () => {
    const accounts = TestBed.inject(LocalAccountService);
    const time = TestBed.inject(TimeTrackingService);
    now += 1000; time.checkpoint(now);
    expect(time.stats().platformMs).toBe(1000);
    await accounts.register('Selene', 'another long passphrase');
    expect(time.stats().platformMs).toBe(0);
    time.ngOnDestroy();
  });
});
