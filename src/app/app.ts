import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TimeTrackingService } from './core/profile/time-tracking.service';
import { LegacyNotificationService } from './core/profile/legacy-notification.service';
import { AchievementRarity } from './core/profile/achievement.service';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  readonly usage = inject(TimeTrackingService);
  readonly notifications = inject(LegacyNotificationService);
  rarityLabel(rarity: AchievementRarity): string { return ({ common: 'Comum', uncommon: 'Incomum', rare: 'Rara', epic: 'Épica', legendary: 'Lendária', mythic: 'Mítica' })[rarity]; }
  rarityIcon(rarity: AchievementRarity): string { return ({ common: '◇', uncommon: '✧', rare: '✦', epic: '✺', legendary: '♛', mythic: '☼' })[rarity]; }
}
