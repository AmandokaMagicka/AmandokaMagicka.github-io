import { Component, Input } from '@angular/core';

export type TarotCardArt = { src: string; alt: string; caption: string; number?: string };

@Component({
  selector: 'app-tarot-card',
  standalone: true,
  template: `
    <figure class="tarot-card" [class.tarot-card-compact]="compact" [attr.aria-label]="art.number ? art.number + ' · ' + art.caption : art.caption">
      <div class="tarot-card-frame">
        <span class="tarot-card-number">{{ art.number || '✧' }}</span>
        <div class="tarot-card-art"><img [src]="art.src" [alt]="art.alt" [loading]="loading" decoding="async" /></div>
        <figcaption>{{ art.caption }}</figcaption>
      </div>
    </figure>
  `,
  styleUrl: './tarot-card.css',
})
export class TarotCardComponent {
  @Input({ required: true }) art!: TarotCardArt;
  @Input() compact = false;
  @Input() loading: 'eager' | 'lazy' = 'lazy';
}
