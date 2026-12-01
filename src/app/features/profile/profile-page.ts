import { Component, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LocalProfileService } from '../../core/profile/local-profile.service';
import { LocalProfile, PROFILE_AVATARS, ProfileAvatar, ProfileValidationErrors, validateProfile } from '../../core/profile/local-profile';

const AVATAR_LABELS: Record<string, string> = {
  moon: 'Lua', sun: 'Sol', raven: 'Corvo', wolf: 'Lobo', star: 'Estrela',
};
const AVATAR_SYMBOLS: Record<string, string> = {
  moon: '☾', sun: '☼', raven: '♜', wolf: '♢', star: '✦',
};

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <section class="profile-page">
      <header class="page-heading">
        <p class="eyebrow">SEU REFÚGIO</p>
        <h1>Perfil local</h1>
        <p>Uma identidade para acompanhar sua jornada neste dispositivo.</p>
      </header>

      @if (profile) {
        <section class="profile-card" aria-label="Perfil atual">
          <div class="avatar avatar-large" [attr.data-avatar]="profile.avatar" aria-hidden="true">{{ avatarSymbol(profile.avatar) }}</div>
          <div class="profile-summary">
            <p class="eyebrow">AVENTUREIRO LOCAL</p>
            <h2>{{ profile.username }}</h2>
            <p>Avatar: {{ avatarLabel(profile.avatar) }}</p>
            <small>Criado em {{ profile.createdAt | date:'dd/MM/yyyy' }}</small>
          </div>
        </section>
      } @else {
        <p class="empty-note">Ainda não há um perfil neste dispositivo. Crie um para começar sua jornada.</p>
      }

      <section class="editor" aria-labelledby="editor-title">
        <p class="eyebrow">{{ profile ? 'PERSONALIZAÇÃO' : 'PRIMEIROS PASSOS' }}</p>
        <h2 id="editor-title">{{ profile ? 'Editar perfil' : 'Criar perfil' }}</h2>
        <form (ngSubmit)="save()" #profileForm="ngForm" novalidate>
          <label for="username">Nome de usuário</label>
          <input id="username" name="username" [(ngModel)]="username" (ngModelChange)="clearErrors()" required minlength="2" maxlength="24" autocomplete="nickname" aria-describedby="username-hint username-error" />
          <small id="username-hint" class="hint">De 2 a 24 caracteres.</small>
          @if (errors.username) { <small id="username-error" class="error" role="alert">{{ errors.username }}</small> }

          <fieldset>
            <legend>Escolha seu avatar</legend>
            <div class="avatar-options">
              @for (avatar of avatars; track avatar) {
                <button type="button" class="avatar-choice" [class.selected]="selectedAvatar === avatar" [attr.aria-pressed]="selectedAvatar === avatar" [attr.aria-label]="avatarLabel(avatar)" (click)="selectAvatar(avatar)">
                  <span class="avatar" [attr.data-avatar]="avatar" aria-hidden="true">{{ avatarSymbol(avatar) }}</span>
                  <span>{{ avatarLabel(avatar) }}</span>
                </button>
              }
            </div>
            @if (errors.avatar) { <small class="error" role="alert">{{ errors.avatar }}</small> }
          </fieldset>

          <div class="actions">
            <button class="primary-button" type="submit">{{ profile ? 'Salvar alterações' : 'Criar perfil' }}</button>
            @if (profile) { <button class="delete-button" type="button" (click)="deleteProfile()">Excluir perfil</button> }
          </div>
        </form>
      </section>
    </section>
  `,
  styles: `
    :host { display: block; }
    .profile-page { max-width: 850px; display: grid; gap: 1.4rem; }
    .page-heading { padding: .3rem 0 .5rem; }
    .eyebrow { color: var(--bronze); font-size: .65rem; letter-spacing: .17em; margin: 0 0 .65rem; }
    h1 { color: var(--ivory); font: 500 clamp(2.2rem, 5vw, 3.5rem)/1.1 var(--font-display); margin: 0; }
    .page-heading > p:last-child, .profile-summary > p:not(.eyebrow), .profile-summary small, .empty-note { color: var(--text-muted); line-height: 1.65; }
    .profile-card, .editor { border: 1px solid var(--line); background: linear-gradient(120deg, #201f1c, #191817); padding: 1.5rem; }
    .profile-card { display: flex; align-items: center; gap: 1.25rem; }
    .profile-summary h2, .editor h2 { color: var(--ivory); font: 500 1.45rem var(--font-display); margin: 0 0 .4rem; }
    .profile-summary p { margin: 0 0 .25rem; }
    .avatar { width: 42px; height: 42px; border: 1px solid rgba(180,154,96,.42); color: var(--bronze); background: radial-gradient(circle, rgba(180,154,96,.15), rgba(130,61,66,.12)); display: grid; place-items: center; font: 1.5rem var(--font-display); }
    .avatar-large { width: 76px; height: 76px; font-size: 2.4rem; }
    .empty-note { border-left: 2px solid var(--bronze); padding: .75rem 1rem; margin: 0; background: rgba(180,154,96,.05); }
    form { display: grid; gap: .45rem; margin-top: 1.2rem; }
    label, legend { color: var(--ivory); font-size: .83rem; }
    input { width: 100%; max-width: 440px; color: var(--ivory); background: #151515; border: 1px solid var(--line); padding: .8rem .9rem; font: inherit; }
    input:focus { border-color: var(--bronze); outline: 1px solid var(--bronze); }
    .hint, .error { display: block; font-size: .72rem; }
    .hint { color: var(--text-faint); }
    .error { color: #e2a0a0; margin-top: .3rem; }
    fieldset { border: 0; padding: 0; margin: 1rem 0 .5rem; }
    legend { margin-bottom: .7rem; }
    .avatar-options { display: flex; flex-wrap: wrap; gap: .6rem; }
    .avatar-choice { display: grid; justify-items: center; gap: .35rem; padding: .55rem; color: var(--text-muted); background: transparent; border: 1px solid var(--line); cursor: pointer; min-width: 76px; }
    .avatar-choice.selected { border-color: var(--bronze); color: var(--ivory); background: rgba(180,154,96,.08); }
    .avatar-choice > span:last-child { font-size: .68rem; }
    .actions { display: flex; flex-wrap: wrap; gap: .7rem; margin-top: .8rem; }
    .actions button { padding: .72rem 1rem; cursor: pointer; border: 1px solid var(--bronze); }
    .primary-button { color: #151515; background: var(--bronze); }
    .delete-button { color: #e2a0a0; background: transparent; border-color: rgba(130,61,66,.8) !important; }
    @media (max-width: 520px) { .profile-card, .editor { padding: 1rem; } }
  `,
})
export class ProfilePage implements OnInit {
  readonly avatars = PROFILE_AVATARS;
  profile: LocalProfile | null = null;
  username = '';
  selectedAvatar: ProfileAvatar = PROFILE_AVATARS[0];
  errors: ProfileValidationErrors = {};

  constructor(private readonly profiles: LocalProfileService) {}

  ngOnInit(): void { this.loadProfile(); }

  save(): void {
    this.errors = validateProfile(this.username, this.selectedAvatar);
    if (Object.keys(this.errors).length > 0) return;
    this.profile = this.profiles.save(this.username, this.selectedAvatar);
    this.username = this.profile.username;
  }

  deleteProfile(): void {
    if (!this.profile || !window.confirm('Excluir este perfil local? Esta ação não pode ser desfeita.')) return;
    this.profiles.delete();
    this.profile = null;
    this.username = '';
    this.selectedAvatar = PROFILE_AVATARS[0];
    this.errors = {};
  }

  selectAvatar(avatar: ProfileAvatar): void { this.selectedAvatar = avatar; this.clearErrors(); }
  clearErrors(): void { this.errors = {}; }
  avatarLabel(avatar: string): string { return AVATAR_LABELS[avatar] ?? avatar; }
  avatarSymbol(avatar: string): string { return AVATAR_SYMBOLS[avatar] ?? '✦'; }

  private loadProfile(): void {
    this.profile = this.profiles.profile;
    if (this.profile) {
      this.username = this.profile.username;
      this.selectedAvatar = this.profile.avatar as ProfileAvatar;
    }
  }
}
