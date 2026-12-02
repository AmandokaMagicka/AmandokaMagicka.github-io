import { Component, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LocalProfileService } from '../../core/profile/local-profile.service';
import { LocalProfile, PROFILE_AVATARS, ProfileAvatar, ProfileImageSelection, ProfileValidationErrors, validateProfile } from '../../core/profile/local-profile';
import { PROFILE_AVATAR_GROUPS, findProfileAvatar } from '../../core/profile/profile-avatars';
import { ProfileImageService } from '../../core/profile/profile-image.service';
import { createReservedNicknameMessagePicker } from '../../core/profile/reserved-nickname-messages';
import { normalizeNickname, validateNickname } from '../../core/profile/reserved-nickname';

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
    .profile-page { max-width: 900px; display: grid; gap: 1.4rem; }
    .page-heading { padding: .3rem 0 .5rem; }
    .eyebrow { color: var(--bronze); font-size: .65rem; letter-spacing: .17em; margin: 0 0 .65rem; }
    h1 { color: var(--ivory); font: 500 clamp(2.2rem, 5vw, 3.5rem)/1.1 var(--font-display); margin: 0; }
    .page-heading > p:last-child, .profile-summary > p:not(.eyebrow), .profile-summary small, .empty-note { color: var(--text-muted); line-height: 1.65; }
    .profile-card, .editor { border: 1px solid var(--line); background: linear-gradient(120deg, #201f1c, #191817); padding: 1.5rem; }
    .profile-card { display: flex; align-items: center; gap: 1.25rem; }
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
  profile: LocalProfile | null = null;
  username = '';
  selectedAvatar: ProfileAvatar = PROFILE_AVATARS[0];
  imageSource: 'preset' | 'custom' = 'preset';
  imagePreviewUrl: string | null = null;
  errors: ProfileValidationErrors = {};
  reservedMessage = '';
  reservedExplanation = '';
  imageError = '';
  private savedImageRef: string | null = null;
  private selectedImage: Blob | null = null;
  private readonly reservedMessagePicker = createReservedNicknameMessagePicker();

  constructor(private readonly profiles: LocalProfileService, private readonly images: ProfileImageService) {}

  ngOnInit(): void { this.loadProfile(); }
  ngOnDestroy(): void { this.revokePreviewUrl(); }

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
      this.reservedExplanation = 'Esse nickname é reservado à Criadora e não pode ser usado por novos perfis.';
    }
    if (this.imageSource === 'custom' && !this.selectedImage && !this.savedImageRef) {
      this.errors.customImage = 'Envie uma foto antes de salvar o perfil.';
    }
    if (Object.keys(this.errors).length > 0) return;

    let newImageRef = this.savedImageRef;
    let newlyStoredImage = false;
    try {
      if (this.imageSource === 'custom' && this.selectedImage) {
        newImageRef = await this.images.save(this.selectedImage);
        newlyStoredImage = true;
      }
      const selection: ProfileImageSelection = this.imageSource === 'custom'
        ? { source: 'custom', imageRef: newImageRef! }
        : { source: 'preset' };
      const oldImageRef = this.profile?.customImageRef ?? null;
      this.profile = this.profiles.save(this.username, this.selectedAvatar, selection);
      this.username = this.profile.username;
      this.savedImageRef = this.profile.customImageRef ?? null;
      this.selectedImage = null;
      if (this.imageSource === 'preset') this.revokePreviewUrl();
      if (oldImageRef && oldImageRef !== this.savedImageRef) await this.images.remove(oldImageRef).catch(() => undefined);
      this.errors = {};
      this.imageError = '';
    } catch (error) {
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
    this.profiles.delete();
    if (imageRef) await this.images.remove(imageRef).catch(() => undefined);
    this.profile = null;
    this.username = '';
    this.selectedAvatar = PROFILE_AVATARS[0];
    this.imageSource = 'preset';
    this.savedImageRef = null;
    this.selectedImage = null;
    this.revokePreviewUrl();
    this.imageError = '';
    this.errors = {};
  }

  selectAvatar(avatar: ProfileAvatar): void { this.selectedAvatar = avatar; this.clearErrors(); }
  clearErrors(): void { this.errors = {}; this.reservedMessage = ''; this.reservedExplanation = ''; }
  avatarLabel(avatar: string): string { return findProfileAvatar(avatar)?.name ?? avatar; }
  avatarSymbol(avatar: string): string { return findProfileAvatar(avatar)?.symbol ?? '✦'; }

  private loadProfile(): void {
    this.profile = this.profiles.profile;
    if (!this.profile) return;
    this.username = this.profile.username;
    this.selectedAvatar = this.profile.avatar as ProfileAvatar;
    this.imageSource = this.profile.avatarSource ?? 'preset';
    this.savedImageRef = this.profile.customImageRef ?? null;
    if (this.imageSource === 'custom' && this.savedImageRef) {
      void this.images.load(this.savedImageRef).then((image) => {
        if (image) this.setPreviewUrl(URL.createObjectURL(image));
        else this.imageError = 'A foto não foi encontrada no armazenamento local.';
      }).catch((error: unknown) => { this.imageError = this.errorMessage(error); });
    }
  }

  private setPreviewUrl(url: string): void {
    this.revokePreviewUrl();
    this.imagePreviewUrl = url;
  }
  private revokePreviewUrl(): void {
    if (this.imagePreviewUrl && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(this.imagePreviewUrl);
    this.imagePreviewUrl = null;
  }
  private normalizeName(value: string): string { return normalizeNickname(value); }
  private errorMessage(error: unknown): string { return error instanceof Error ? error.message : 'Não foi possível salvar a imagem.'; }
}
