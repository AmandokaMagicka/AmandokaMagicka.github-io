import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="home-hero" aria-labelledby="home-title">
      <img class="hero-background" src="assets/scenes/astral-citadel-hero.png" alt="" aria-hidden="true" />
      <div class="hero-copy">
        <p class="eyebrow"><span aria-hidden="true">✦</span> UM UNIVERSO DE RPG E MISTÉRIO</p>
        <h1 id="home-title">A sua jornada<br />começa <em>sob as estrelas.</em></h1>
        <p class="intro">Crie uma identidade mística, descubra símbolos do zodíaco e do tarô e tenha seus dados sempre à mão.</p>
        <div class="hero-actions">
          <a class="primary-link" routerLink="/perfil">Descobrir meu perfil <span aria-hidden="true">↗</span></a>
          <a class="quiet-link" routerLink="/dados"><span aria-hidden="true">◇</span> Rolar os dados</a>
        </div>
        <p class="hero-footnote"><span aria-hidden="true">☽</span> Um refúgio para quem vive histórias extraordinárias.</p>
      </div>
      <div class="hero-seal" aria-hidden="true"><span class="seal-orbit"></span><span class="seal-moon">☽</span><span class="seal-star">✦</span><small>ASTROLOGIA · TARÔ · AVENTURA</small></div>
      <span class="hero-caption">A CITADELA SOB O CÉU VIOLETA</span>
    </section>

    <section class="home-discover" aria-labelledby="discover-title">
      <header class="section-heading"><div><p class="eyebrow">ESCOLHA POR ONDE COMEÇAR</p><h2 id="discover-title">Seu espaço entre as estrelas</h2></div></header>
      <div class="discovery-grid">
        <a class="discovery-card identity-card" routerLink="/perfil">
          <img src="assets/mystic/arcana-high-priestess-sample.png" alt="Ilustração original da Sacerdotisa do tarô" loading="lazy" />
          <div class="card-copy"><p class="eyebrow">IDENTIDADE MÍSTICA</p><h3>Crie seu perfil</h3><p>Escolha seu nickname, signo e, se desejar, um arcano para representar sua jornada.</p><span class="card-link">Explorar perfil <span aria-hidden="true">↗</span></span></div>
        </a>
        <a class="discovery-card dice-card" routerLink="/dados">
          <img class="dice-card-art" src="assets/scenes/amethyst-dice-card.png" alt="" loading="lazy" />
          <div class="card-copy"><p class="eyebrow">FERRAMENTA DE JOGO</p><h3>Dados &amp; rolagens</h3><p>Prepare expressões, role seus dados e consulte o histórico guardado neste dispositivo.</p><span class="card-link">Abrir os dados <span aria-hidden="true">↗</span></span></div>
        </a>
        <a class="discovery-card legacy-card" routerLink="/perfil" [queryParams]="{tab:'achievements'}">
          <img src="assets/mystic/zodiac-scorpio-sample.png" alt="Ilustração original do signo de Escorpião" loading="lazy" />
          <div class="card-copy"><p class="eyebrow">MARCOS PESSOAIS</p><h3>Seu legado</h3><p>Acompanhe as conquistas e as estatísticas disponíveis para seu perfil local.</p><span class="card-link">Ver conquistas <span aria-hidden="true">↗</span></span></div>
        </a>
      </div>
      <p class="world-note"><span aria-hidden="true">✧</span> Campanhas e personagens ainda não estão disponíveis. Seus espaços permanecem reservados para futuras aventuras.</p>
    </section>
  `,
  styleUrl: './home-page.css',
})
export class HomePage {}
