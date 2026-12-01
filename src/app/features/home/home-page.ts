import { Component } from '@angular/core';
import { SectionPanel } from '../../shared/components/section-panel/section-panel';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [SectionPanel],
  template: `
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow"><span></span> CRÔNICAS DE UM NOVO MUNDO</p>
        <h1>Uma história<br />aguarda <em>seu começo.</em></h1>
        <p class="intro">Amandoka Magicka é um RPG de mesa para um jogador, onde escolhas moldam campanhas e cada encontro conta uma história.</p>
        <div class="hero-note"><span aria-hidden="true">✧</span><span>O primeiro capítulo começa pela fundação.<br /><small>As aventuras serão construídas passo a passo.</small></span></div>
      </div>
      <div class="sigil" aria-hidden="true"><div class="sigil-ring"><span>✧</span><i>✦</i></div><small>ADVENTURA · ESCOLHA · DESTINO</small></div>
    </section>

    <div class="section-heading"><div><p class="eyebrow">VISÃO DO PROJETO</p><h2>Os pilares desta jornada</h2></div><span>01 — 03</span></div>
    <div class="pillars">
      <app-section-panel eyebrow="01 · HISTÓRIA" title="Narrativas ramificadas">
        <p>Campanhas predefinidas nas quais eventos e escolhas abrem caminhos diferentes.</p>
      </app-section-panel>
      <app-section-panel eyebrow="02 · ESTRATÉGIA" title="Aventura tática">
        <p>Exploração em mapas quadriculados e encontros por turnos para um herói.</p>
      </app-section-panel>
      <app-section-panel eyebrow="03 · IMAGINAÇÃO" title="Um mestre determinístico">
        <p>Um motor baseado em regras, eventos e condições conduz a jornada sem IA.</p>
      </app-section-panel>
    </div>
  `,
  styleUrl: './home-page.css',
})
export class HomePage {}
