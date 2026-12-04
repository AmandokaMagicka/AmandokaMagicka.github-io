import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LocalAccountService } from '../../core/profile/local-account.service';
import { TarotCardComponent, TarotCardArt } from '../../shared/components/tarot-card/tarot-card';
import { AchievementMedallionComponent } from '../../shared/components/achievement-medallion/achievement-medallion';

@Component({
  selector: 'app-legacy-page', standalone: true, imports: [RouterLink, TarotCardComponent, AchievementMedallionComponent], templateUrl: './legacy-page.html', styleUrl: './legacy-page.css',
})
export class LegacyPage {
  readonly accounts = inject(LocalAccountService);
  readonly identityCard: TarotCardArt = { src: 'assets/mystic/arcana-high-priestess-sample.png', alt: 'Gravura mística da Sacerdotisa entre dois pilares', caption: 'A Sacerdotisa', number: 'II' };
  openRegistration(): void { document.dispatchEvent(new CustomEvent('amandoka-register')); }
  readonly rarities = ['Comum', 'Incomum', 'Rara', 'Épica', 'Lendária', 'Mítica'];
}
