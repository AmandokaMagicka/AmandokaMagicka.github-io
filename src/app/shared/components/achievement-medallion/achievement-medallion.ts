import { Component, Input } from '@angular/core';
import { AchievementRarity } from '../../../core/profile/achievement.service';

const ART_BY_ACHIEVEMENT: Record<string, string> = {
  'first-chapter': 'arcane-book', 'blood-on-blade': 'swords-shield',
  'destiny-smiled': 'compass', 'destiny-spat': 'raven-skull',
  'by-a-thread': 'swords-shield', 'beyond-the-grave': 'raven-skull',
  'silver-tongue': 'arcane-book', 'living-legend': 'mythic-crown',
  'until-the-end': 'arcane-book', 'against-fate': 'compass',
  'platform-newcomer': 'hourglass', 'platform-apprentice': 'arcane-book',
  'platform-tavern-regular': 'hourglass', 'platform-time-traveler': 'compass',
  'platform-grimoire-devotee': 'arcane-book', 'platform-chronicle-keeper': 'raven-skull',
  'platform-immortal-adventurer': 'mythic-crown', 'platform-eternity': 'hourglass',
  'platform-usucapiao': 'mythic-crown', 'example-first-steps': 'hourglass',
  'example-beyond-horizon': 'compass', 'example-proof-of-courage': 'swords-shield',
  'example-voices-of-fate': 'arcane-book',
};

@Component({
  selector: 'app-achievement-medallion',
  standalone: true,
  template: '<span class="achievement-medallion" [class.is-locked]="locked" [class.is-large]="large" [attr.data-rarity]="rarity"><img [src]="assetPath" [alt]="name" width="512" height="512" decoding="async" fetchpriority="low" /></span>',
  styleUrl: './achievement-medallion.css',
})
export class AchievementMedallionComponent {
  @Input({ required: true }) achievementId = '';
  @Input({ required: true }) name = '';
  @Input({ required: true }) rarity: AchievementRarity = 'common';
  @Input() locked = false;
  @Input() large = false;

  get assetPath(): string {
    const art = ART_BY_ACHIEVEMENT[this.achievementId] ?? 'arcane-book';
    return `assets/achievements/${art}.webp`;
  }
}
