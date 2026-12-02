import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LocalAccountService } from '../../core/profile/local-account.service';

@Component({
  selector: 'app-legacy-page', standalone: true, imports: [RouterLink], templateUrl: './legacy-page.html', styleUrl: './legacy-page.css',
})
export class LegacyPage {
  readonly accounts = inject(LocalAccountService);
  openRegistration(): void { document.dispatchEvent(new CustomEvent('amandoka-register')); }
  readonly rarities = ['Comum', 'Incomum', 'Rara', 'Épica', 'Lendária', 'Mítica'];
}
