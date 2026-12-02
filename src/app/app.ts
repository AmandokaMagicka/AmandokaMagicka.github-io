import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { TimeTrackingService } from './core/profile/time-tracking.service';
import { LegacyNotificationService } from './core/profile/legacy-notification.service';
import { AchievementRarity } from './core/profile/achievement.service';
import { LocalProfileService } from './core/profile/local-profile.service';
import { ProfileImageService } from './core/profile/profile-image.service';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit, OnDestroy {
  readonly profiles = inject(LocalProfileService);
  private readonly router = inject(Router);
  private readonly profileImages = inject(ProfileImageService);
  headerPhotoUrl: string | null = null;
  private headerImageRef: string | null = null;
  private readonly navigationSubscription: Subscription;
  constructor() {
    this.navigationSubscription = this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => this.refreshHeaderPhoto());
  }
  ngOnInit(): void { this.refreshHeaderPhoto(); }
  ngOnDestroy(): void { this.navigationSubscription.unsubscribe(); this.clearHeaderPhoto(); }
  readonly usage = inject(TimeTrackingService);
  readonly notifications = inject(LegacyNotificationService);
  rarityLabel(rarity: AchievementRarity): string { return ({ common: 'Comum', uncommon: 'Incomum', rare: 'Rara', epic: 'Épica', legendary: 'Lendária', mythic: 'Mítica' })[rarity]; }
  rarityIcon(rarity: AchievementRarity): string { return ({ common: '◇', uncommon: '✧', rare: '✦', epic: '✺', legendary: '♛', mythic: '☼' })[rarity]; }
  openProfileMode(mode: 'create' | 'login'): void { void this.router.navigate(['/perfil'], { queryParams: { mode } }); }
  logout(): void { this.profiles.deactivate(); void this.router.navigate(['/']); }
  private refreshHeaderPhoto(): void {
    const reference = this.profiles.activeProfile?.customImageRef ?? null;
    if (reference === this.headerImageRef) return;
    this.clearHeaderPhoto();
    this.headerImageRef = reference;
    if (reference) void this.profileImages.load(reference).then((image) => {
      if (this.headerImageRef === reference && image) this.headerPhotoUrl = URL.createObjectURL(image);
    }).catch(() => undefined);
  }
  private clearHeaderPhoto(): void {
    if (this.headerPhotoUrl) URL.revokeObjectURL(this.headerPhotoUrl);
    this.headerPhotoUrl = null;
    this.headerImageRef = null;
  }
}
