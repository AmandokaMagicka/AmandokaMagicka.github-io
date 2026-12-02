import { Injectable, signal } from '@angular/core';
import { AchievementDefinition } from './achievement.service';

export interface LegacyAchievementNotification { definition: AchievementDefinition; unlockedAt: string; }

@Injectable({ providedIn: 'root' })
export class LegacyNotificationService {
  readonly current = signal<LegacyAchievementNotification | null>(null);
  private readonly queue: LegacyAchievementNotification[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private startedAt = 0;
  private remainingMs = 5000;
  private paused = false;

  enqueue(notification: LegacyAchievementNotification): void {
    this.queue.push(notification);
    if (!this.current()) this.showNext();
  }
  clear(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null; this.queue.length = 0; this.current.set(null); this.remainingMs = 5000; this.paused = false;
  }
  pause(): void {
    if (this.paused || !this.current()) return;
    this.paused = true;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; this.remainingMs = Math.max(0, this.remainingMs - (Date.now() - this.startedAt)); }
  }
  resume(): void { if (!this.paused) return; this.paused = false; this.armTimer(); }
  close(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null; this.current.set(null); this.remainingMs = 5000; this.paused = false; this.showNext();
  }
  private showNext(): void {
    const next = this.queue.shift();
    if (!next) return;
    this.current.set(next); this.remainingMs = 5000; this.armTimer();
  }
  private armTimer(): void {
    if (this.paused || !this.current()) return;
    this.startedAt = Date.now();
    this.timer = setTimeout(() => { this.timer = null; this.current.set(null); this.remainingMs = 5000; this.showNext(); }, this.remainingMs);
  }
}
