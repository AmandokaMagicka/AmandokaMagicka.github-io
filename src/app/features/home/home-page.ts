import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TarotCardComponent } from '../../shared/components/tarot-card/tarot-card';
import { LocalAccountService } from '../../core/profile/local-account.service';
import { LocalProfileService } from '../../core/profile/local-profile.service';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, TarotCardComponent],
  template: `
    <section class="home-hero" aria-labelledby="home-title">
      <img class="hero-background" src="assets/scenes/astral-citadel-hero.png" alt="" aria-hidden="true" />
      <div class="hero-copy">
        <p class="eyebrow"><span aria-hidden="true">✦</span> UM UNIVERSO DE RPG E MISTÉRIO</p>
        <h1 id="home-title">A sua jornada<br />começa <em>sob as estrelas.</em></h1>
        <p class="intro">@if (hasCompletedProfile) { Seu perfil está pronto para acompanhar sua jornada. Explore as ferramentas e role os dados sempre que precisar. } @else if (accounts.signedIn) { Sua conta está pronta. Complete sua identidade mística e tenha seus dados sempre à mão. } @else { Crie uma identidade mística, descubra símbolos do zodíaco e do tarô e tenha seus dados sempre à mão. }</p>
        <div class="hero-actions" [class.single-action]="hasCompletedProfile">
          @if (!accounts.signedIn) { <button class="primary-link" type="button" (click)="openRegistration()" aria-label="Sua identidade mística. Descubra os símbolos que representam sua identidade e comece a construir seu legado. Criar minha conta">Criar minha conta <span aria-hidden="true">↗</span></button> }
          @else if (!hasCompletedProfile) { <a class="primary-link" routerLink="/perfil">Completar meu perfil <span aria-hidden="true">↗</span></a> }
          <a class="quiet-link" routerLink="/dados"><span aria-hidden="true">◇</span> Rolar os dados</a>
        </div>
        <p class="hero-footnote">@if (hasCompletedProfile) { Continue sua jornada no seu próprio ritmo. } @else { Um refúgio para quem vive histórias extraordinárias. }</p>
      </div>
      <div class="hero-brand" aria-label="Amandoka Magicka">
        <img class="hero-emblem" src="assets/brand/arcane-emblem.png" alt="" />
        <span class="hero-brand-name">Amandoka</span>
        <span class="hero-brand-subtitle"><i aria-hidden="true"></i><span>MAGICKA</span><i aria-hidden="true"></i></span>
        <span class="hero-brand-ornament" aria-hidden="true">✧ · ✦ · ✧</span>
      </div>
      <span class="hero-caption">A CITADELA SOB O CÉU VIOLETA</span>
    </section>

    <section class="home-discover" aria-labelledby="discover-title">
      <header class="section-heading"><div><p class="eyebrow">ESCOLHA POR ONDE COMEÇAR</p><h2 id="discover-title">Seu espaço entre as estrelas</h2></div></header>
      <div class="discovery-grid">
        @if (accounts.signedIn) {
        <a class="discovery-card identity-card" [routerLink]="'/perfil'" [attr.aria-label]="hasCompletedProfile ? 'Sua identidade mística. Explore sua identidade, personalize seu perfil e acompanhe seu legado. Meu perfil' : 'Complete sua identidade. Personalize seu perfil e escolha os símbolos que representam você. Completar perfil'">
          <app-tarot-card class="home-tarot-card" style="width:min(100%,180px);margin:1rem auto" [art]="homeArcana" />
          <div class="card-copy"><p class="eyebrow">IDENTIDADE MÍSTICA</p><h3>{{ hasCompletedProfile ? 'Sua identidade mística' : 'Complete sua identidade' }}</h3><p>{{ hasCompletedProfile ? 'Explore sua identidade, personalize seu perfil e acompanhe seu legado.' : 'Personalize seu perfil e escolha os símbolos que representam você.' }}</p><span class="card-link">{{ hasCompletedProfile ? 'Meu perfil' : 'Completar perfil' }} <span aria-hidden="true">↗</span></span></div>
        </a>
        } @else {
        <button class="discovery-card identity-card identity-card-action" type="button" (click)="openRegistration()" aria-label="Sua identidade mística. Descubra os símbolos que representam sua identidade e comece a construir seu legado. Criar minha conta">
          <app-tarot-card class="home-tarot-card" style="width:min(100%,180px);margin:1rem auto" [art]="homeArcana" />
          <span class="card-copy"><span class="eyebrow">IDENTIDADE MÍSTICA</span><span class="card-title">Sua identidade mística</span><span class="card-description">Descubra os símbolos que representam sua identidade e comece a construir seu legado.</span><span class="card-link">Criar minha conta <span aria-hidden="true">↗</span></span></span>
        </button>
        }
        <a class="discovery-card dice-card" routerLink="/dados">
          <img class="dice-card-art" src="assets/scenes/amethyst-dice-card.png" alt="" loading="lazy" />
          <div class="card-copy"><p class="eyebrow">FERRAMENTA DE JOGO</p><h3>Dados &amp; rolagens</h3><p>Prepare expressões, role seus dados e consulte o histórico guardado neste dispositivo.</p><span class="card-link">Abrir os dados <span aria-hidden="true">↗</span></span></div>
        </a>
        <a class="discovery-card legacy-card" routerLink="/legado">
          <img src="assets/mystic/zodiac-scorpio-sample.png" alt="Ilustração original do signo de Escorpião" loading="lazy" />
          <div class="card-copy"><p class="eyebrow">SUA HISTÓRIA</p><h3>Seu legado</h3><p>Conheça o universo, os personagens e as memórias que poderão acompanhar sua jornada.</p><span class="card-link">Conhecer o universo <span aria-hidden="true">↗</span></span></div>
        </a>
      </div>
      <p class="world-note"><span aria-hidden="true">✧</span> Campanhas e personagens ainda não estão disponíveis. Seus espaços permanecem reservados para futuras aventuras.</p>
    </section>
  `,
  styleUrl: './home-page.css',
})
export class HomePage {
  readonly accounts = inject(LocalAccountService);
  private readonly profiles = inject(LocalProfileService);
  get hasCompletedProfile(): boolean { this.profiles.revision(); return this.accounts.signedIn && !!this.profiles.profile?.zodiacId; }
  openRegistration(): void { document.dispatchEvent(new CustomEvent('amandoka-register')); }
  readonly homeArcana = { src: 'assets/mystic/arcana-high-priestess-sample.png', alt: 'Gravura mística da Sacerdotisa entre dois pilares', caption: 'A Sacerdotisa', number: 'II' };
}
