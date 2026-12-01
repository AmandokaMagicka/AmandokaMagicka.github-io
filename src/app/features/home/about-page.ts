import { Component } from '@angular/core';
import { SectionPanel } from '../../shared/components/section-panel/section-panel';

@Component({
  selector: 'app-about-page',
  standalone: true,
  imports: [SectionPanel],
  template: `
    <div class="page-heading"><p class="eyebrow">O PROJETO</p><h1>Um grimório em construção.</h1><p>Amandoka Magicka combina narrativa e estratégia em uma experiência individual de fantasia sombria.</p></div>
    <app-section-panel eyebrow="DIREÇÃO" title="Construído capítulo por capítulo">
      <p>A fundação estabelece a navegação, a identidade visual e os serviços locais que sustentarão as próximas etapas. As funcionalidades de jogo serão desenvolvidas em etapas independentes.</p>
      <p>O projeto pretende seguir o SRD 5.2 de D&D 2024 para suas regras, com conteúdo público carregado de fontes configuradas explicitamente.</p>
    </app-section-panel>
  `,
  styles: `
    :host { display: grid; gap: 1.5rem; max-width: 850px; }
    .page-heading { padding: 1.2rem 0; }
    .eyebrow { color: var(--bronze); font-size: .68rem; letter-spacing: .17em; }
    h1 { color: var(--ivory); font: 500 clamp(2.4rem, 5vw, 3.8rem)/1.05 var(--font-display); margin: .8rem 0; }
    .page-heading > p:last-child, app-section-panel p { color: var(--text-muted); line-height: 1.75; max-width: 650px; }
    app-section-panel p + p { margin-top: 1rem; }
  `,
})
export class AboutPage {}
