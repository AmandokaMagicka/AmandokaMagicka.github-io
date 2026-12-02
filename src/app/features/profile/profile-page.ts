import { Component, OnDestroy, OnInit } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LocalProfileService } from '../../core/profile/local-profile.service';
import { LocalProfile, PROFILE_AVATARS, ProfileAvatar, ProfileImageSelection, ProfileValidationErrors, validateProfile } from '../../core/profile/local-profile';
import { PROFILE_AVATAR_GROUPS, findProfileAvatar } from '../../core/profile/profile-avatars';
import { ProfileImageService } from '../../core/profile/profile-image.service';
import { createReservedNicknameMessagePicker } from '../../core/profile/reserved-nickname-messages';
import { normalizeNickname, validateNickname } from '../../core/profile/reserved-nickname';
import { ALL_ACHIEVEMENTS, AchievementRarity, AchievementService } from '../../core/profile/achievement.service';
import { LegacyAudioService } from '../../core/profile/legacy-audio.service';
import { TimeTrackingService } from '../../core/profile/time-tracking.service';

type SymbolOption = { id: ProfileAvatar; name: string; symbol: string };

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule],
  template: `
    <section class="profile-page">
      <header class="page-heading">
        <p class="eyebrow">SEU REFÚGIO</p>
        <h1>Perfil local</h1>
        <p>Uma identidade para acompanhar sua jornada neste dispositivo.</p>
      </header>

      @if (profile) {
        <nav class="profile-tabs" aria-label="Seções do perfil" role="tablist">
          @for (tab of tabs; track tab.id) { <button type="button" role="tab" [attr.aria-selected]="activeTab === tab.id" [class.active]="activeTab === tab.id" (click)="activeTab = tab.id">{{ tab.label }}</button> }
        </nav>
        @if (activeTab === 'overview') {
        <section class="profile-card" aria-label="Perfil atual">
          @if (coverPreviewUrl) { <img class="cover-photo" [src]="coverPreviewUrl" alt="Imagem de capa do perfil" /> } @else { <div class="cover-placeholder" aria-label="Capa temática padrão"><span>✦</span></div> }
          @if (imageSource === 'custom' && imagePreviewUrl) {
            <img class="avatar avatar-large custom-avatar" [src]="imagePreviewUrl" alt="Foto de perfil" />
          } @else {
            <span class="avatar avatar-large" [attr.data-avatar]="profile.avatar" aria-hidden="true">{{ avatarSymbol(profile.avatar) }}</span>
          }
          <div class="profile-summary">
            <p class="eyebrow">AVENTUREIRO LOCAL</p>
            <h2>
              {{ profile.username }}
              @if (profile.creatorIdentity === 'creator') {
                <span class="creator-badge" aria-label="Título exclusivo: Criadora"><span aria-hidden="true">♛</span> Criadora</span>
              }
            </h2>
            <p>{{ imageSource === 'custom' ? 'Foto personalizada' : 'Avatar: ' + avatarLabel(profile.avatar) }}</p>
            <small>Criado em {{ profile.createdAt | date:'dd/MM/yyyy' }}</small>
          </div>
        </section>
        <section class="legacy-panel">
          <p class="eyebrow">IDENTIDADE SIMBÓLICA</p>
          <p class="subtle">Escolhas pessoais e opcionais. Não alteram regras ou atributos.</p>
          <div class="symbol-actions">
            <button type="button" (click)="openSymbol('zodiac')">{{ symbolName(profile.zodiacId) || 'Escolher signo' }}</button>
            <button type="button" (click)="openSymbol('arcana')">{{ symbolName(profile.arcanaId) || 'Escolher arcano' }}</button>
          </div>
        </section>
        <section class="legacy-panel" aria-labelledby="profile-statistics-title">
          <p class="eyebrow">LEGADO DO AVENTUREIRO</p><h2 id="profile-statistics-title">Estatísticas</h2>
          <div class="statistics-grid">
            <div><small>Tempo na plataforma</small><strong>{{ formatDuration(usage.stats().platformMs) }}</strong></div>
            <div><small>Tempo em campanhas</small><strong>{{ formatDuration(usage.stats().campaignPlayedMs) }}</strong></div>
            <div><small>Campanhas iniciadas</small><strong>{{ usage.stats().campaignsStarted }}</strong></div>
            <div><small>Campanhas concluídas</small><strong>{{ usage.stats().campaignsCompleted }}</strong></div>
            <div><small>Personagens criados</small><strong>{{ usage.stats().charactersCreated }}</strong></div>
            <div><small>Conquistas desbloqueadas</small><strong>{{ usage.stats().achievementsUnlocked }}</strong></div>
            <div><small>Sessão visível atual</small><strong>{{ formatDuration(usage.stats().currentSessionMs) }}</strong></div>
            <div><small>Último acesso</small><strong>{{ usage.stats().lastAccessAt | date:'dd/MM/yyyy HH:mm' }}</strong></div>
            <div><small>Atividade atual</small><strong>{{ usage.stats().isIdle ? 'Inativo' : 'Ativo' }}</strong></div>
          </div>
          @if (usage.stats().campaignPlayedMs === 0) { <p class="subtle">O tempo de campanha será registrado quando as aventuras forem integradas.</p> }
        </section>
        }
        @if (activeTab === 'achievements') { <section class="legacy-panel"><p class="eyebrow">LEGADO DO AVENTUREIRO</p><h2>Conquistas</h2><p class="subtle">Eventos reais de campanha ainda não estão integrados; marcos de tempo consideram somente uso visível.</p><div class="achievement-grid">@for (achievement of achievements; track achievement.id) { <article class="achievement-card" [attr.data-rarity]="achievement.rarity"><span class="achievement-mark" aria-hidden="true">{{ rarityIcon(achievement.rarity) }}</span><div><strong>{{ achievement.name }}</strong><p>{{ achievement.description }}</p>@if (achievementUnlock(achievement.id); as unlocked) { <small>{{ rarityLabel(achievement.rarity) }} · Desbloqueada em {{ unlocked.unlockedAt | date:'dd/MM/yyyy HH:mm' }}</small> } @else { <small>{{ rarityLabel(achievement.rarity) }} · Bloqueada</small> }</div></article> }</div></section> }
        @if (activeTab === 'collection') { <section class="legacy-panel"><p class="eyebrow">LEGADO DO AVENTUREIRO</p><h2>Coleção</h2><p class="subtle">Suas miniaturas e recompensas cosméticas aparecerão aqui quando forem conquistadas.</p></section> }
        @if (activeTab === 'history') { <section class="legacy-panel"><p class="eyebrow">LEGADO DO AVENTUREIRO</p><h2>Histórico de aventuras</h2><p class="subtle">Suas campanhas aparecerão aqui quando o sistema de aventuras estiver disponível.</p></section> }
      } @else {
        <p class="empty-note">Ainda não há um perfil neste dispositivo. Crie um para começar sua jornada.</p>
      }

      <section class="editor" aria-labelledby="editor-title">
        <p class="eyebrow">{{ profile ? 'PERSONALIZAÇÃO' : 'PRIMEIROS PASSOS' }}</p>
        <h2 id="editor-title">{{ profile ? 'Editar perfil' : 'Criar perfil' }}</h2>
        <form (ngSubmit)="save()" #profileForm="ngForm" novalidate>
          <label for="username">Nome de usuário</label>
          <input id="username" name="username" [(ngModel)]="username" (ngModelChange)="clearErrors()" required minlength="2" maxlength="24" autocomplete="nickname" aria-describedby="username-hint username-error reserved-explanation" />
          <small id="username-hint" class="hint">De 2 a 24 caracteres. Nicknames que imitem a Criadora são reservados.</small>
          @if (errors.username) { <small id="username-error" class="error" role="alert">{{ reservedMessage || errors.username }}</small> }
          @if (reservedExplanation) { <small id="reserved-explanation" class="reserved-explanation" role="status">{{ reservedExplanation }}</small> }

          <fieldset class="image-source-fieldset">
            <legend>Imagem de perfil</legend>
            <div class="image-source-options">
              <label><input type="radio" name="imageSource" value="preset" [(ngModel)]="imageSource" (ngModelChange)="clearErrors()" /> Avatar predefinido</label>
              <label><input type="radio" name="imageSource" value="custom" [(ngModel)]="imageSource" (ngModelChange)="clearErrors()" /> Foto personalizada</label>
            </div>
            @if (imageSource === 'custom') {
              <label class="upload-label" for="profile-image">Enviar foto</label>
              <input id="profile-image" class="file-input" type="file" accept="image/png,image/jpeg,image/webp" (change)="selectImage($event)" aria-describedby="image-hint image-error" />
              <small id="image-hint" class="hint">PNG, JPEG ou WebP, até 5 MB. A imagem fica neste navegador.</small>
              @if (imagePreviewUrl) {
                <div class="image-preview">
                  <img [src]="imagePreviewUrl" alt="Pré-visualização da foto de perfil" />
                  <button type="button" class="remove-image-button" (click)="removeCustomImage()">Remover foto personalizada</button>
                </div>
              }
              @if (errors.customImage) { <small id="image-error" class="error" role="alert">{{ errors.customImage }}</small> }
              @if (imageError) { <small class="error" role="alert">{{ imageError }}</small> }
            }
          </fieldset>

          @if (profile) {
            <fieldset class="image-source-fieldset">
              <legend>Imagem de capa</legend>
              <label class="upload-label" for="cover-image">{{ coverPreviewUrl ? 'Substituir capa' : 'Enviar capa' }}</label>
              <input id="cover-image" class="file-input" type="file" accept="image/png,image/jpeg,image/webp" (change)="selectCover($event)" aria-describedby="cover-hint" />
              <small id="cover-hint" class="hint">PNG, JPEG ou WebP, até 5 MB. A capa fica neste navegador.</small>
              @if (coverPreviewUrl) { <div class="image-preview"><img class="cover-preview" [src]="coverPreviewUrl" alt="Pré-visualização da capa" /><button type="button" class="remove-image-button" (click)="removeCover()">Remover capa</button></div> }
              @if (coverError) { <small class="error" role="alert">{{ coverError }}</small> }
            </fieldset>
          }

          @if (imageSource === 'preset') {
            @for (group of avatarGroups; track group.id) {
              <fieldset class="avatar-group">
                <legend>{{ group.name }}</legend>
                <div class="avatar-options" [attr.data-group]="group.id">
                  @for (avatar of group.avatars; track avatar.id) {
                    <button type="button" class="avatar-choice" [class.selected]="selectedAvatar === avatar.id" [attr.aria-pressed]="selectedAvatar === avatar.id" [attr.aria-label]="avatar.name" (click)="selectAvatar(avatar.id)">
                      <span class="avatar" [attr.data-avatar]="avatar.id" aria-hidden="true"><span>{{ avatar.symbol }}</span><i></i></span>
                      <span>{{ avatar.name }}</span>
                    </button>
                  }
                </div>
              </fieldset>
            }
            @if (errors.avatar) { <small class="error" role="alert">{{ errors.avatar }}</small> }
          }

          <fieldset class="audio-settings">
            <legend>Notificações e áudio</legend>
            <label class="audio-toggle"><input type="checkbox" [ngModel]="audioPreferences.enabled" name="achievement-sounds" (ngModelChange)="updateAudio({ enabled: $event })" /> Sons de conquistas</label>
            <label class="audio-toggle" for="achievement-volume">Volume: {{ (audioPreferences.volume * 100) | number:'1.0-0' }}%</label>
            <input id="achievement-volume" name="achievement-volume" type="range" min="0" max="100" step="1" [ngModel]="audioPreferences.volume * 100" (ngModelChange)="updateAudio({ volume: $event / 100 })" />
            <button type="button" class="secondary-button" (click)="testNotification()">Testar notificação</button>
          </fieldset>

          <div class="actions">
            <button class="primary-button" type="submit">{{ profile ? 'Salvar alterações' : 'Criar perfil' }}</button>
            @if (profile) { <button class="delete-button" type="button" (click)="deleteProfile()">Excluir perfil</button> }
          </div>
        </form>
      </section>
      @if (symbolModal) {
        <div class="modal-backdrop" (click)="closeSymbol()" (keydown.escape)="closeSymbol()">
          <section class="symbol-modal" role="dialog" aria-modal="true" aria-labelledby="symbol-title" (click)="$event.stopPropagation()">
            <button class="modal-close" type="button" aria-label="Fechar" (click)="closeSymbol()">×</button>
            <p class="eyebrow">{{ symbolModal.kind === 'zodiac' ? 'ZODÍACO' : 'ARCANOS MAIORES' }}</p><h2 id="symbol-title">{{ symbolModal.item.name }}</h2>
            <p class="subtle">{{ symbolDescription(symbolModal.item.id) }}</p>
            <div class="symbol-grid" aria-label="Opções disponíveis">
              @for (item of symbolOptions(symbolModal.kind); track item.id) { <button type="button" [class.selected]="item.id === symbolModal.item.id" (click)="selectSymbolOption(item.id)">{{ item.name }}</button> }
            </div>
            <button type="button" class="remove-symbol" (click)="removeSymbol()">Remover escolha</button>
            <div class="actions"><button class="primary-button" type="button" (click)="applySymbol()">Aplicar</button><button type="button" (click)="closeSymbol()">Voltar</button></div>
          </section>
        </div>
      }
      @if (demoNotification) { <aside class="demo-toast" role="status" aria-live="polite"><span aria-hidden="true">✧</span><div><strong>Conquista desbloqueada</strong><p>Prévia da notificação; seu legado não foi alterado.</p></div><button type="button" aria-label="Fechar notificação" (click)="closeDemoNotification()">×</button></aside> }
    </section>
  `,
  styles: `
    :host { display: block; }
    .profile-page { max-width: 900px; display: grid; gap: 1.4rem; }
    .profile-tabs { display: flex; gap: .35rem; overflow-x: auto; border-bottom: 1px solid var(--line); }
    .profile-tabs button, .symbol-actions button { flex: 0 0 auto; color: var(--text-muted); background: transparent; border: 1px solid var(--line); padding: .7rem .9rem; cursor: pointer; }
    .profile-tabs button.active { color: var(--ivory); border-color: var(--bronze); }
    .legacy-panel { border: 1px solid var(--line); background: #1b1a18; padding: 1.3rem; }
    .legacy-panel h2 { color: var(--ivory); font: 500 1.4rem var(--font-display); margin: .2rem 0 .5rem; }
    .subtle { color: var(--text-muted); line-height: 1.6; }
    .symbol-actions { display:flex; flex-wrap:wrap; gap:.65rem; }
    .modal-backdrop { position:fixed; inset:0; z-index:1000; display:grid; place-items:center; padding:1rem; background:#000b; }
    .symbol-modal { position:relative; width:min(100%, 440px); padding:1.6rem; background:#201f1c; border:1px solid var(--bronze); box-shadow:0 1rem 4rem #000a; }
    .modal-close { position:absolute; right:.6rem; top:.5rem; background:transparent; color:var(--ivory); border:0; font-size:1.5rem; cursor:pointer; }
    .symbol-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(115px,1fr)); gap:.4rem; max-height:35vh; overflow:auto; margin:1rem 0; }
    .symbol-grid button, .remove-symbol { color:var(--text-muted); background:transparent; border:1px solid var(--line); padding:.55rem; cursor:pointer; }
    .symbol-grid button.selected { color:var(--ivory); border-color:var(--bronze); }
    .achievement-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(230px,1fr)); gap:.65rem; margin-top:1rem; }
    .statistics-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:.6rem; }.statistics-grid div { display:grid; gap:.35rem; padding:.8rem; background:#171615; border:1px solid var(--line); }.statistics-grid small { color:var(--text-muted); font-size:.67rem; }.statistics-grid strong { color:var(--ivory); font:500 1.05rem var(--font-display); }
    .achievement-card { display:flex; gap:.75rem; padding:.8rem; background:#171615; border:1px solid var(--line); border-left:3px solid var(--rarity-color); }
    .achievement-card[data-rarity="common"] { --rarity-color:#93999E; }.achievement-card[data-rarity="uncommon"] { --rarity-color:#57966D; }.achievement-card[data-rarity="rare"] { --rarity-color:#578FC8; }.achievement-card[data-rarity="epic"] { --rarity-color:#A477CE; }.achievement-card[data-rarity="legendary"] { --rarity-color:#C6A052; }.achievement-card[data-rarity="mythic"] { --rarity-color:#B84C58; }
    .achievement-mark { color:var(--rarity-color); font-size:1.35rem; }.achievement-card strong { color:var(--ivory); }.achievement-card p { color:var(--text-muted); font-size:.75rem; line-height:1.45; margin:.3rem 0; }.achievement-card small { color:var(--rarity-color); font-size:.65rem; }
    .audio-settings { border:0; border-top:1px solid var(--line); padding:1rem 0 0; margin:1rem 0; }.audio-settings legend { padding-top:1rem; }.audio-toggle { display:flex; align-items:center; gap:.5rem; margin:.55rem 0; color:var(--text-muted); }.audio-toggle input { accent-color:var(--bronze); }.secondary-button { color:var(--ivory); background:transparent; border:1px solid var(--line); padding:.65rem .9rem; cursor:pointer; }
    .demo-toast { position:fixed; z-index:1100; right:1.2rem; top:1.2rem; width:min(360px,calc(100vw - 2rem)); display:flex; align-items:center; gap:.8rem; padding:1rem; background:#201f1c; border:1px solid var(--bronze); box-shadow:0 1rem 3rem #000a; color:var(--ivory); animation:toast-in .22s ease-out; }.demo-toast>span { color:var(--bronze); font-size:1.6rem; }.demo-toast p { color:var(--text-muted); margin:.25rem 0 0; font-size:.75rem; }.demo-toast button { margin-left:auto; color:var(--ivory); background:transparent; border:0; font-size:1.3rem; cursor:pointer; }
    @keyframes toast-in { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
    @media (prefers-reduced-motion: reduce) { .demo-toast { animation:none; } } @media (max-width:600px) { .demo-toast { right:1rem; top:1rem; } }
    .page-heading { padding: .3rem 0 .5rem; }
    .eyebrow { color: var(--bronze); font-size: .65rem; letter-spacing: .17em; margin: 0 0 .65rem; }
    h1 { color: var(--ivory); font: 500 clamp(2.2rem, 5vw, 3.5rem)/1.1 var(--font-display); margin: 0; }
    .page-heading > p:last-child, .profile-summary > p:not(.eyebrow), .profile-summary small, .empty-note { color: var(--text-muted); line-height: 1.65; }
    .profile-card, .editor { border: 1px solid var(--line); background: linear-gradient(120deg, #201f1c, #191817); padding: 1.5rem; }
    .profile-card { display: flex; align-items: center; gap: 1.25rem; }
    .cover-photo, .cover-placeholder { position:absolute; width:min(100%, 900px); height:160px; object-fit:cover; opacity:.38; }
    .cover-placeholder { display:grid; place-items:center; color:var(--bronze); font-size:2rem; background:radial-gradient(ellipse at 50% 100%, #49412e, #171614 75%); }
    .profile-card { position:relative; min-height:190px; padding-top:115px; isolation:isolate; }
    .profile-card > :not(.cover-photo):not(.cover-placeholder) { position:relative; z-index:1; }
    .cover-photo, .cover-placeholder { z-index:-1; top:0; left:0; }
    .cover-preview { width:min(100%, 400px); height:120px; object-fit:cover; }
    .profile-summary h2, .editor h2 { color: var(--ivory); font: 500 1.45rem var(--font-display); margin: 0 0 .4rem; }
    .profile-summary h2 { display: flex; align-items: center; flex-wrap: wrap; gap: .7rem; }
    .profile-summary p { margin: 0 0 .25rem; }
    .avatar { position: relative; width: 42px; height: 42px; flex: 0 0 auto; overflow: hidden; border: 1px solid rgba(180,154,96,.55); color: var(--bronze); background: radial-gradient(circle at 50% 44%, rgba(180,154,96,.2), rgba(130,61,66,.12) 58%, #161514); display: grid; place-items: center; font: 1.35rem var(--font-display); }
    .avatar::before { position: absolute; content: ''; inset: 4px; border: 1px solid rgba(216,206,183,.22); border-radius: 50%; }
    .avatar > span { position: relative; z-index: 1; text-shadow: 0 0 8px currentColor; }
    .avatar-large { width: 76px; height: 76px; font-size: 2.35rem; }
    .empty-note { border-left: 2px solid var(--bronze); padding: .75rem 1rem; margin: 0; background: rgba(180,154,96,.05); }
    form { display: grid; gap: .45rem; margin-top: 1.2rem; }
    label, legend { color: var(--ivory); font-size: .83rem; }
    input:not([type='radio']):not([type='file']) { width: 100%; max-width: 440px; color: var(--ivory); background: #151515; border: 1px solid var(--line); padding: .8rem .9rem; font: inherit; }
    input:focus-visible, button:focus-visible { outline: 2px solid var(--bronze); outline-offset: 2px; }
    .hint, .error, .reserved-explanation { display: block; font-size: .72rem; line-height: 1.5; }
    .hint { color: var(--text-faint); }
    .error { color: #e2a0a0; margin-top: .3rem; }
    .reserved-explanation { color: #d6bd81; }
    fieldset { border: 0; padding: 0; margin: 1rem 0 .5rem; }
    legend { margin-bottom: .7rem; }
    .image-source-options { display: flex; flex-wrap: wrap; gap: .7rem 1.2rem; }
    .image-source-options label { display: inline-flex; align-items: center; gap: .45rem; color: var(--text-muted); }
    .image-source-options input { accent-color: var(--bronze); }
    .upload-label { display: block; margin: 1rem 0 .4rem; }
    .file-input { display: block; color: var(--text-muted); font: inherit; font-size: .75rem; }
    .image-preview { display: flex; align-items: center; flex-wrap: wrap; gap: .9rem; margin-top: .9rem; }
    .avatar-group { border-top: 1px solid var(--line); padding-top: .85rem; }
    .avatar-options { display: grid; grid-template-columns: repeat(auto-fill, minmax(82px, 1fr)); gap: .55rem; }
    .avatar-choice { display: grid; justify-items: center; align-content: start; gap: .4rem; padding: .55rem .35rem; color: var(--text-muted); background: transparent; border: 1px solid var(--line); cursor: pointer; min-height: 82px; }
    .avatar-choice.selected { border-color: var(--bronze); color: var(--ivory); background: rgba(180,154,96,.08); }
    .avatar-choice .avatar { width: 42px; height: 42px; }
    .avatar-choice > span:last-child { font-size: .68rem; text-align: center; }
    .actions { display: flex; flex-wrap: wrap; gap: .7rem; margin-top: .8rem; }
    .actions button { padding: .72rem 1rem; cursor: pointer; border: 1px solid var(--bronze); }
    .primary-button { color: #151515; background: var(--bronze); }
    .delete-button { color: #e2a0a0; background: transparent; border-color: rgba(130,61,66,.8) !important; }
    @media (max-width: 520px) { .profile-card, .editor { padding: 1rem; } }
  `,
})
export class ProfilePage implements OnInit, OnDestroy {
  readonly avatarGroups = PROFILE_AVATAR_GROUPS;
  readonly achievements = ALL_ACHIEVEMENTS;
  readonly tabs = [{ id: 'overview', label: 'Visão geral' }, { id: 'achievements', label: 'Conquistas' }, { id: 'collection', label: 'Coleção' }, { id: 'history', label: 'Histórico de aventuras' }] as const;
  activeTab: string = 'overview';
  demoNotification = false;
  audioPreferences = { enabled: true, volume: 0.65 };
  constructor(private readonly profiles: LocalProfileService, private readonly images: ProfileImageService, private readonly audio: LegacyAudioService, private readonly achievementService: AchievementService, readonly usage: TimeTrackingService) { this.audioPreferences = { ...audio.preferences }; }
  private demoTimer: ReturnType<typeof setTimeout> | null = null;
  symbolModal: { kind: 'zodiac' | 'arcana'; item: SymbolOption } | null = null;
  pendingSymbols: { zodiacId?: string | null; arcanaId?: string | null } = {};
  profile: LocalProfile | null = null;
  username = '';
  selectedAvatar: ProfileAvatar = PROFILE_AVATARS[0];
  imageSource: 'preset' | 'custom' = 'preset';
  imagePreviewUrl: string | null = null;
  coverPreviewUrl: string | null = null;
  coverError = '';
  errors: ProfileValidationErrors = {};
  reservedMessage = '';
  reservedExplanation = '';
  imageError = '';
  private savedImageRef: string | null = null;
  private savedCoverRef: string | null = null;
  private selectedImage: Blob | null = null;
  private selectedCover: Blob | null = null;
  private coverRemovalPending = false;
  private readonly reservedMessagePicker = createReservedNicknameMessagePicker();

  ngOnInit(): void { this.loadProfile(); }
  ngOnDestroy(): void { this.revokePreviewUrl(); this.revokeCoverPreviewUrl(); if (this.demoTimer) clearTimeout(this.demoTimer); }

  async save(): Promise<void> {
    this.clearErrors();
    const allowReservedNickname = this.profile?.creatorIdentity === 'creator'
      && this.normalizeName(this.username) === this.normalizeName(this.profile.username);
    const nickname = validateNickname(this.username, { allowReservedCreator: allowReservedNickname });
    const imageSelection: ProfileImageSelection = this.imageSource === 'custom'
      ? { source: 'custom', imageRef: this.savedImageRef ?? '' }
      : { source: 'preset' };
    this.errors = validateProfile(this.username, this.selectedAvatar, {
      allowReservedNickname,
      imageSelection: this.imageSource === 'custom' && this.selectedImage
        ? { source: 'custom', imageRef: 'pending-image' }
        : imageSelection,
    });
    if (!nickname.valid && nickname.error === 'reserved') {
      this.reservedMessage = this.reservedMessagePicker();
      this.reservedExplanation = 'Este nickname é reservado exclusivamente à Criadora. Escolha outro nome.';
    }
    if (this.imageSource === 'custom' && !this.selectedImage && !this.savedImageRef) {
      this.errors.customImage = 'Envie uma foto antes de salvar o perfil.';
    }
    if (Object.keys(this.errors).length > 0) return;

    let newImageRef = this.savedImageRef;
    let newlyStoredImage = false;
    let newCoverRef = this.savedCoverRef;
    let newlyStoredCover = false;
      if (this.coverRemovalPending) newCoverRef = null;
    try {
      if (this.imageSource === 'custom' && this.selectedImage) {
        newImageRef = await this.images.save(this.selectedImage);
        newlyStoredImage = true;
      }
      if (this.selectedCover) { newCoverRef = await this.images.save(this.selectedCover); newlyStoredCover = true; }
      const selection: ProfileImageSelection = this.imageSource === 'custom'
        ? { source: 'custom', imageRef: newImageRef! }
        : { source: 'preset' };
      const oldImageRef = this.profile?.customImageRef ?? null;
      let savedProfile = this.profiles.save(this.username, this.selectedAvatar, selection);
      if ((newlyStoredCover || this.coverRemovalPending) && (newCoverRef || this.coverRemovalPending)) savedProfile = this.profiles.updatePersonalization({ zodiacId: savedProfile.zodiacId ?? null, arcanaId: savedProfile.arcanaId ?? null, coverImageRef: newCoverRef }) ?? savedProfile;
      if (Object.keys(this.pendingSymbols).length) this.profile = this.profiles.updatePersonalization({
        zodiacId: 'zodiacId' in this.pendingSymbols ? this.pendingSymbols.zodiacId! : savedProfile.zodiacId ?? null,
        arcanaId: 'arcanaId' in this.pendingSymbols ? this.pendingSymbols.arcanaId! : savedProfile.arcanaId ?? null,
        coverImageRef: savedProfile.coverImageRef ?? null,
      }) ?? savedProfile;
      else this.profile = savedProfile;
      this.pendingSymbols = {};
      const oldCoverRef = this.savedCoverRef;
      this.savedCoverRef = this.profile.coverImageRef ?? null;
      this.selectedCover = null;
      if (oldCoverRef && oldCoverRef !== this.savedCoverRef) await this.images.remove(oldCoverRef).catch(() => undefined);
      this.username = this.profile.username;
      this.savedImageRef = this.profile.customImageRef ?? null;
      this.selectedImage = null;
      if (this.imageSource === 'preset') this.revokePreviewUrl();
      if (oldImageRef && oldImageRef !== this.savedImageRef) await this.images.remove(oldImageRef).catch(() => undefined);
      this.errors = {};
      this.imageError = '';
    } catch (error) {
      if (newlyStoredCover && newCoverRef) await this.images.remove(newCoverRef).catch(() => undefined);
      if (newlyStoredImage && newImageRef) await this.images.remove(newImageRef).catch(() => undefined);
      this.errors = validateProfile(this.username, this.selectedAvatar, {
        allowReservedNickname,
        imageSelection: this.imageSource === 'custom' ? { source: 'custom', imageRef: this.savedImageRef ?? '' } : { source: 'preset' },
      });
      if (this.imageSource === 'custom' && !this.savedImageRef && !this.selectedImage) this.errors.customImage = this.errorMessage(error);
      else if (Object.keys(this.errors).length === 0) this.errors.customImage = this.errorMessage(error);
    }
  }

  async selectImage(event: Event): Promise<void> {
    this.imageError = '';
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      await this.images.validate(file);
      this.selectedImage = file;
      this.setPreviewUrl(URL.createObjectURL(file));
      this.imageSource = 'custom';
      this.errors = {};
      this.imageError = '';
    } catch (error) {
      this.imageError = this.errorMessage(error);
      this.errors.customImage = this.imageError;
    }
  }

  async selectCover(event: Event): Promise<void> {
    this.coverError = '';
      this.coverRemovalPending = false;
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try { await this.images.validate(file); this.selectedCover = file; this.setCoverPreviewUrl(URL.createObjectURL(file)); }
    catch (error) { this.coverError = this.errorMessage(error); }
  }
  async removeCover(): Promise<void> {
    this.selectedCover = null;
    this.coverRemovalPending = true;
    if (this.profile) this.profile = { ...this.profile, coverImageRef: null };
    this.revokeCoverPreviewUrl();
  }

  async removeCustomImage(): Promise<void> {
    const imageRef = this.savedImageRef;
    if (this.profile && imageRef) {
      try {
        this.profile = this.profiles.save(this.profile.username, this.profile.avatar, { source: 'preset' });
        await this.images.remove(imageRef).catch(() => undefined);
      } catch (error) {
        this.imageError = this.errorMessage(error);
        return;
      }
    }
    this.savedImageRef = null;
    this.selectedImage = null;
    this.imageSource = 'preset';
    this.revokePreviewUrl();
    this.imageError = '';
    this.errors = {};
  }

  async deleteProfile(): Promise<void> {
    if (!this.profile || !window.confirm('Excluir este perfil local? Esta ação não pode ser desfeita.')) return;
    const imageRef = this.profile.customImageRef;
    const coverRef = this.profile.coverImageRef;
    this.profiles.delete();
    if (imageRef) await this.images.remove(imageRef).catch(() => undefined);
    if (coverRef) await this.images.remove(coverRef).catch(() => undefined);
    this.profile = null;
    this.pendingSymbols = {};
    this.username = '';
    this.selectedAvatar = PROFILE_AVATARS[0];
    this.imageSource = 'preset';
    this.savedImageRef = null;
    this.savedCoverRef = null;
    this.coverRemovalPending = false;
    this.selectedCover = null;
    this.revokeCoverPreviewUrl();
    this.selectedImage = null;
    this.revokePreviewUrl();
    this.imageError = '';
    this.errors = {};
  }

  selectAvatar(avatar: ProfileAvatar): void { this.selectedAvatar = avatar; this.clearErrors(); }
  clearErrors(): void { this.errors = {}; this.reservedMessage = ''; this.reservedExplanation = ''; }
  avatarLabel(avatar: string): string { return findProfileAvatar(avatar)?.name ?? avatar; }
  avatarSymbol(avatar: string): string { return findProfileAvatar(avatar)?.symbol ?? '✦'; }
  symbolName(id: string | null | undefined): string { return id ? this.avatarLabel(id) : ''; }
  openSymbol(kind: 'zodiac' | 'arcana'): void {
    const group = PROFILE_AVATAR_GROUPS.find((entry) => entry.id === (kind === 'zodiac' ? 'zodiac' : 'arcana'))!;
    const existingId = kind === 'zodiac' ? this.profile?.zodiacId : this.profile?.arcanaId;
    const selectedId = group.avatars.some((entry) => entry.id === existingId) ? existingId! : group.avatars[0].id;
    const item = findProfileAvatar(selectedId)!;
    this.symbolModal = { kind, item };
  }
  symbolOptions(kind: 'zodiac' | 'arcana'): readonly SymbolOption[] {
    const group = PROFILE_AVATAR_GROUPS.find((entry) => entry.id === (kind === 'zodiac' ? 'zodiac' : 'arcana'))!;
    return group.avatars as unknown as readonly SymbolOption[];
  }
  selectSymbolOption(id: ProfileAvatar): void {
    if (this.symbolModal) this.symbolModal = { kind: this.symbolModal.kind, item: findProfileAvatar(id)! };
  }
  removeSymbol(): void {
    if (!this.symbolModal) return;
    this.pendingSymbols[this.symbolModal.kind === 'zodiac' ? 'zodiacId' : 'arcanaId'] = null;
    this.closeSymbol();
  }
  closeSymbol(): void { this.symbolModal = null; }
  applySymbol(): void {
    if (!this.symbolModal) return;
    const field = this.symbolModal.kind === 'zodiac' ? 'zodiacId' : 'arcanaId';
    this.pendingSymbols[field] = this.symbolModal.item.id;
    if (this.profile) this.profile = { ...this.profile, ...this.pendingSymbols };
    this.symbolModal = null;
  }
  symbolDescription(id: string): string { return `Interpretação simbólica tradicional associada a ${this.avatarLabel(id)}. É uma referência cultural e estética, não uma afirmação científica sobre personalidade.`; }
  rarityLabel(rarity: AchievementRarity): string { return ({ common: 'Comum', uncommon: 'Incomum', rare: 'Rara', epic: 'Épica', legendary: 'Lendária', mythic: 'Mítica' })[rarity]; }
  rarityIcon(rarity: AchievementRarity): string { return ({ common: '◇', uncommon: '✧', rare: '✦', epic: '✺', legendary: '♛', mythic: '☼' })[rarity]; }
  achievementUnlock(id: string) { return this.achievementService.unlocked.find((entry) => entry.achievementId === id) ?? null; }
  updateAudio(changes: Partial<typeof this.audioPreferences>): void { this.audioPreferences = { ...this.audioPreferences, ...changes }; this.audio.savePreferences(this.audioPreferences); }
  testNotification(): void { this.demoNotification = true; this.audio.playTest(); if (this.demoTimer) clearTimeout(this.demoTimer); this.demoTimer = setTimeout(() => { this.demoNotification = false; this.demoTimer = null; }, 5000); }
  closeDemoNotification(): void { this.demoNotification = false; if (this.demoTimer) clearTimeout(this.demoTimer); this.demoTimer = null; }
  formatDuration(milliseconds: number): string { const minutes = Math.floor(milliseconds / 60_000); const hours = Math.floor(minutes / 60); const rest = minutes % 60; return `${hours}h ${rest.toString().padStart(2, '0')}min`; }

  private loadProfile(): void {
    this.profile = this.profiles.profile;
    if (!this.profile) return;
    this.username = this.profile.username;
    this.selectedAvatar = this.profile.avatar as ProfileAvatar;
    this.imageSource = this.profile.avatarSource ?? 'preset';
    this.savedImageRef = this.profile.customImageRef ?? null;
    this.savedCoverRef = this.profile.coverImageRef ?? null;
    if (this.imageSource === 'custom' && this.savedImageRef) {
      void this.images.load(this.savedImageRef).then((image) => {
        if (image) this.setPreviewUrl(URL.createObjectURL(image));
        else this.imageError = 'A foto não foi encontrada no armazenamento local.';
      }).catch((error: unknown) => { this.imageError = this.errorMessage(error); });
    }
    if (this.savedCoverRef) void this.images.load(this.savedCoverRef).then((image) => { if (image) this.setCoverPreviewUrl(URL.createObjectURL(image)); else this.coverError = 'A capa não foi encontrada no armazenamento local.'; }).catch((error: unknown) => { this.coverError = this.errorMessage(error); });
  }

  private setPreviewUrl(url: string): void {
    this.revokePreviewUrl();
    this.imagePreviewUrl = url;
  }
  private revokePreviewUrl(): void {
    if (this.imagePreviewUrl && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(this.imagePreviewUrl);
    this.imagePreviewUrl = null;
  }
  private setCoverPreviewUrl(url: string): void { this.revokeCoverPreviewUrl(); this.coverPreviewUrl = url; }
  private revokeCoverPreviewUrl(): void { if (this.coverPreviewUrl) URL.revokeObjectURL(this.coverPreviewUrl); this.coverPreviewUrl = null; }
  private normalizeName(value: string): string { return normalizeNickname(value); }
  private errorMessage(error: unknown): string { return error instanceof Error ? error.message : 'Não foi possível salvar a imagem.'; }
}
