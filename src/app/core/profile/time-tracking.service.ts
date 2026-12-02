import { DOCUMENT } from '@angular/common';
import { Inject, Injectable, InjectionToken, OnDestroy, signal } from '@angular/core';
import { AchievementService } from './achievement.service';
import { LegacyAudioService } from './legacy-audio.service';
import { LegacyNotificationService } from './legacy-notification.service';
import { LocalStorageService } from '../storage/local-storage.service';
import { LocalAccountService } from './local-account.service';
import { normalizeNickname } from './reserved-nickname';

export interface TimeTrackingClock { now(): number; every(callback: () => void, milliseconds: number): ReturnType<typeof setInterval>; cancel(handle: ReturnType<typeof setInterval>): void; }
export const TIME_TRACKING_CLOCK = new InjectionToken<TimeTrackingClock>('TIME_TRACKING_CLOCK', { providedIn: 'root', factory: () => ({ now: () => Date.now(), every: (cb, ms) => setInterval(cb, ms), cancel: (handle) => clearInterval(handle) }) });
export interface TimeTrackingStats { platformMs: number; currentSessionMs: number; lastAccessAt: string; campaignPlayedMs: number; campaignsStarted: number; campaignsCompleted: number; charactersCreated: number; achievementsUnlocked: number; isIdle: boolean; }
export interface FutureCampaignTimeContract { campaignId: string; characterId: string; activeMilliseconds: number; startedAt: string; lastSessionAt: string; paused: boolean; }

interface StoredTimeState { schemaVersion: 1; platformMs: number; lastAccessAt: string; }
const STORAGE_KEY = 'amandoka-magicka.time-tracking';
const LEASE_KEY = 'amandoka-magicka.time-tracking-owner';
const TICK_MS = 1000;
const LEASE_MS = 2600;
const IDLE_MS = 5 * 60_000;

/** Pure, deterministic accounting for visible, elected-tab time. Lost timer intervals are capped rather than inventing background time. */
export class VisibleTimeAccumulator {
  private checkpointAt: number;
  totalMs: number;
  sessionMs = 0;
  constructor(startedAt: number, totalMs = 0) { this.checkpointAt = startedAt; this.totalMs = totalMs; }
  checkpoint(now: number, visible: boolean, ownsTabLease: boolean): number {
    if (!Number.isFinite(now)) return 0;
    if (now < this.checkpointAt) { this.checkpointAt = now; return 0; }
    const elapsed = Math.min(now - this.checkpointAt, 1500);
    this.checkpointAt = now;
    if (!visible || !ownsTabLease) return 0;
    this.totalMs += elapsed; this.sessionMs += elapsed; return elapsed;
  }
  resetCheckpoint(now: number): void { this.checkpointAt = now; }
  synchronizeTotal(totalMs: number): void { if (Number.isFinite(totalMs) && totalMs > this.totalMs) this.totalMs = totalMs; }
}

export class TabLeaseCoordinator {
  constructor(private readonly tabStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, private readonly ownerId: string, private readonly leaseMs = LEASE_MS, private readonly leaseKey = LEASE_KEY) {}
  claim(now: number): boolean {
    try {
      const raw = this.tabStorage.getItem(this.leaseKey);
      if (raw) {
        const lease = JSON.parse(raw) as { ownerId?: string; expiresAt?: number };
        if (lease.ownerId !== this.ownerId && typeof lease.expiresAt === 'number' && lease.expiresAt > now) return false;
      }
      this.tabStorage.setItem(this.leaseKey, JSON.stringify({ ownerId: this.ownerId, expiresAt: now + this.leaseMs }));
      const confirmed = JSON.parse(this.tabStorage.getItem(this.leaseKey) ?? 'null') as { ownerId?: string } | null;
      return confirmed?.ownerId === this.ownerId;
    } catch { return false; }
  }
  release(): void {
    try {
      const raw = this.tabStorage.getItem(this.leaseKey);
      if (raw && (JSON.parse(raw) as { ownerId?: string }).ownerId === this.ownerId) this.tabStorage.removeItem(this.leaseKey);
    } catch { /* A failed release expires naturally. */ }
  }
}

@Injectable({ providedIn: 'root' })
export class TimeTrackingService implements OnDestroy {
  readonly stats = signal<TimeTrackingStats>({ platformMs: 0, currentSessionMs: 0, lastAccessAt: '', campaignPlayedMs: 0, campaignsStarted: 0, campaignsCompleted: 0, charactersCreated: 0, achievementsUnlocked: 0, isIdle: false });
  private readonly ownerId = createOwnerId();
  private readonly lease: TabLeaseCoordinator | null;
  private readonly accumulator: VisibleTimeAccumulator;
  private lastActivityAt: number;
  private timer: ReturnType<typeof setInterval> | null = null;
  private wasVisible: boolean;
  private lastCheckpointOwnedLease = false;
  private destroyed = false;
  private activeAccount: string | null;
  private readonly removeSessionListener: () => void;

  constructor(
    private readonly storage: LocalStorageService,
    private readonly achievements: AchievementService,
    private readonly audio: LegacyAudioService,
    private readonly notifications: LegacyNotificationService,
    private readonly accounts: LocalAccountService,
    @Inject(TIME_TRACKING_CLOCK) private readonly clock: TimeTrackingClock,
    @Inject(DOCUMENT) private readonly document: Document,
  ) {
    try { this.lease = new TabLeaseCoordinator(localStorage, this.ownerId); } catch { this.lease = null; }
    const now = clock.now(); this.lastActivityAt = now;
    this.activeAccount = this.accountId();
    const saved = this.activeAccount ? readStoredState(storage.get<unknown>(this.storageKey())) : null;
    const lastAccessAt = new Date(now).toISOString();
    this.accumulator = new VisibleTimeAccumulator(now, saved?.platformMs ?? 0);
    this.wasVisible = this.visible();
    if (this.activeAccount) this.persist(lastAccessAt);
    this.publish(lastAccessAt);
    this.removeSessionListener = accounts.onSessionChange(() => this.syncSession());
    if (this.activeAccount) this.timer = clock.every(() => this.checkpoint(), TICK_MS);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    for (const eventName of ['pointerdown', 'keydown', 'scroll', 'touchstart']) document.addEventListener(eventName, this.onActivity, { passive: true });
  }

  /** Test seam and deterministic manual checkpoint. */
  checkpoint(now = this.clock.now(), wasVisibleBeforeTransition = false): void {
    if (this.destroyed) return;
    const account = this.accountId();
    if (account !== this.activeAccount) {
      this.releaseLease(); this.notifications.clear(); this.audio.stop();
      this.activeAccount = account; this.accumulator.totalMs = account ? (readStoredState(this.storage.get<unknown>(this.storageKey()))?.platformMs ?? 0) : 0;
      this.accumulator.sessionMs = 0; this.accumulator.resetCheckpoint(now); this.lastCheckpointOwnedLease = false;
      this.publish('');
      return;
    }
    if (!account) { this.releaseLease(); this.lastCheckpointOwnedLease = false; this.accumulator.resetCheckpoint(now); this.publish(''); return; }
    const shared = readStoredState(this.storage.get<unknown>(this.storageKey()));
    if (shared) this.accumulator.synchronizeTotal(shared.platformMs);
    const visible = wasVisibleBeforeTransition || this.visible();
    if (!visible) { this.lastCheckpointOwnedLease = false; this.releaseLease(); this.accumulator.checkpoint(now, false, false); this.wasVisible = false; this.publish(shared?.lastAccessAt); return; }
    const owner = wasVisibleBeforeTransition ? this.lastCheckpointOwnedLease : this.claimLease(now);
    const increment = this.accumulator.checkpoint(now, true, owner);
    this.lastCheckpointOwnedLease = owner;
    this.wasVisible = true;
    if (increment > 0) {
      const lastAccessAt = shared?.lastAccessAt ?? this.stats().lastAccessAt ?? new Date(now).toISOString();
      this.persist(lastAccessAt);
      try {
        const unlocked = this.achievements.processPlatformTime(this.accumulator.totalMs, new Date(now).toISOString());
        for (const definition of unlocked) { this.notifications.enqueue({ definition, unlockedAt: new Date(now).toISOString() }); this.audio.playRarity(definition.rarity); }
      } catch { /* Persistence or browser audio failures do not interrupt time accumulation. */ }
    }
    this.publish(shared?.lastAccessAt);
  }

  get sessionDurationMs(): number { return this.accumulator.sessionMs; }
  get isIdle(): boolean { return this.clock.now() - this.lastActivityAt >= IDLE_MS; }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.removeSessionListener();
    if (this.timer) this.clock.cancel(this.timer);
    this.document.removeEventListener('visibilitychange', this.onVisibilityChange);
    for (const eventName of ['pointerdown', 'keydown', 'scroll', 'touchstart']) this.document.removeEventListener(eventName, this.onActivity);
    if (this.activeAccount && this.visible()) this.checkpoint();
    this.releaseLease();
  }

  private readonly onVisibilityChange = (): void => {
    const now = this.clock.now();
    if (this.wasVisible && !this.visible()) { this.checkpoint(now, true); this.releaseLease(); }
    else this.accumulator.resetCheckpoint(now);
    this.wasVisible = this.visible();
  };
  private readonly onActivity = (): void => { this.lastActivityAt = this.clock.now(); this.publish(); };
  private visible(): boolean { return this.document.visibilityState === 'visible'; }

  private claimLease(now: number): boolean {
    return this.lease?.claim(now) ?? false;
  }
  private releaseLease(): void { this.lease?.release(); }
  private persist(lastAccessAt = this.stats().lastAccessAt): void {
    if (!this.activeAccount) return;
    try { this.storage.set(this.storageKey(), { schemaVersion: 1, platformMs: this.accumulator.totalMs, lastAccessAt } satisfies StoredTimeState); } catch { /* Tracking must never prevent the application from running. */ }
  }
  endSession(): void {
    if (this.activeAccount) this.checkpoint();
    this.releaseLease(); this.notifications.clear(); this.audio.stop();
    if (this.timer) this.clock.cancel(this.timer);
    this.timer = null; this.activeAccount = null; this.accumulator.totalMs = 0; this.accumulator.sessionMs = 0; this.publish('');
  }
  startSession(): void {
    const account = this.accountId(); if (!account) return;
    this.activeAccount = account; const now = this.clock.now();
    const saved = readStoredState(this.storage.get<unknown>(this.storageKey()));
    this.accumulator.totalMs = saved?.platformMs ?? 0; this.accumulator.sessionMs = 0; this.accumulator.resetCheckpoint(now);
    this.publish(saved?.lastAccessAt ?? '');
    if (!this.timer) this.timer = this.clock.every(() => this.checkpoint(), TICK_MS);
  }
  private accountId(): string | null { const nickname = this.accounts.activeNickname; return nickname ? normalizeNickname(nickname) : null; }
  private storageKey(): string { return `${STORAGE_KEY}.${this.activeAccount ?? ''}`; }
  private syncSession(): void {
    const next = this.accountId(); if (next === this.activeAccount) return;
    if (this.timer) this.clock.cancel(this.timer); this.timer = null;
    this.releaseLease(); this.notifications.clear(); this.audio.stop(); this.activeAccount = next;
    const now = this.clock.now(); const saved = next ? readStoredState(this.storage.get<unknown>(this.storageKey())) : null;
    this.accumulator.totalMs = saved?.platformMs ?? 0; this.accumulator.sessionMs = 0; this.accumulator.resetCheckpoint(now);
    this.lastCheckpointOwnedLease = false; this.publish(saved?.lastAccessAt ?? '');
    if (next) this.timer = this.clock.every(() => this.checkpoint(), TICK_MS);
  }
  private publish(lastAccessAt = this.stats().lastAccessAt): void {
    this.stats.set({ platformMs: this.accumulator.totalMs, currentSessionMs: this.accumulator.sessionMs, lastAccessAt, campaignPlayedMs: 0,
      ...this.achievements.gameStats, achievementsUnlocked: this.achievements.unlocked.length, isIdle: this.isIdle });
  }
}

function readStoredState(value: unknown): StoredTimeState | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Partial<StoredTimeState>;
  return item.schemaVersion === 1 && typeof item.platformMs === 'number' && Number.isFinite(item.platformMs) && item.platformMs >= 0
    && typeof item.lastAccessAt === 'string' && Number.isFinite(Date.parse(item.lastAccessAt)) ? item as StoredTimeState : null;
}
function createOwnerId(): string { return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Math.random()}-${Date.now()}`; }
