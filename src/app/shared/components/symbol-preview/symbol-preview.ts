import { Component, Input } from '@angular/core';
import { TarotCardComponent, TarotCardArt } from '../tarot-card/tarot-card';

@Component({
  selector: 'app-symbol-preview', standalone: true, imports: [TarotCardComponent],
  template: `<aside class="symbol-preview" role="tooltip"><div class="preview-art">@if (kind === 'arcana' && art) { <app-tarot-card [art]="art" [loading]="'eager'" /> } @else if (art) { <img [src]="art.src" [alt]="art.alt" /> } @else { <span class="pending">✧</span> }</div><div class="preview-copy"><p class="eyebrow">{{ kind === 'zodiac' ? 'MEDALHÃO ZODIACAL' : 'ARCANO MAIOR' }}</p><h3>{{ number ? number + ' · ' : '' }}{{ title }}</h3><p><strong>{{ kind === 'zodiac' ? 'Elemento' : 'Arquétipo' }}:</strong> {{ archetype }}</p><p><strong>{{ kind === 'zodiac' ? 'Período' : 'Significado' }}:</strong> {{ meaning }}</p><p><strong>Palavras-chave:</strong> {{ keywords }}</p><p class="description">{{ description }}</p></div></aside>`,
  styles: [`.symbol-preview{position:fixed;z-index:1200;left:50%;bottom:24px;transform:translateX(-50%);display:grid;grid-template-columns:110px minmax(180px,260px);gap:14px;width:min(390px,calc(100vw - 24px));padding:12px;border:1px solid #c5a65b;border-radius:9px;background:radial-gradient(ellipse at 20% 0,#6e4a8e35,transparent 55%),#121116;color:#ddd3be;box-shadow:0 12px 30px #000b,inset 0 0 0 2px #6e4a8e55;animation:preview-in .18s ease-out}.preview-art{display:grid;place-items:center;min-width:0}.preview-art>img{width:100px;height:100px;object-fit:cover;border:2px solid #c5a65b;border-radius:50%;box-shadow:0 0 14px #d7b65c66}.preview-art app-tarot-card{display:block;width:100px;filter:drop-shadow(0 0 8px #d7b65c55)}.preview-copy{min-width:0}.eyebrow{margin:0;color:#b08d57;font-size:.58rem;letter-spacing:.13em}.preview-copy h3{margin:.18rem 0 .5rem;color:#f0e5ca;font:600 1rem Georgia,serif}.preview-copy p{margin:.25rem 0;font-size:.72rem;line-height:1.4}.description{color:#bdb3a0}.pending{font-size:2rem;color:#b08d57}@keyframes preview-in{from{opacity:0;transform:translate(-50%,5px)}to{opacity:1;transform:translate(-50%,0)}}@media(max-width:560px){.symbol-preview{left:12px;right:12px;bottom:12px;transform:none;width:auto;grid-template-columns:82px minmax(0,1fr);max-height:45vh;overflow:auto}.preview-art>img{width:74px;height:74px}.preview-art app-tarot-card{width:72px}}@media(prefers-reduced-motion:reduce){.symbol-preview{animation:none}}`],
})
export class SymbolPreviewComponent {
  @Input({ required: true }) kind!: 'zodiac' | 'arcana';
  @Input({ required: true }) title!: string;
  @Input() number = '';
  @Input() archetype = '';
  @Input() meaning = '';
  @Input() keywords = '';
  @Input() description = '';
  @Input() art: TarotCardArt | null = null;
}
