import { Component, HostListener, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { TimeTrackingService } from './core/profile/time-tracking.service';
import { LegacyNotificationService } from './core/profile/legacy-notification.service';
import { AchievementRarity } from './core/profile/achievement.service';
import { LocalProfileService } from './core/profile/local-profile.service';
import { ProfileImageService } from './core/profile/profile-image.service';
import { LocalAccountService } from './core/profile/local-account.service';
import { VisualPreferencesService } from './core/profile/visual-preferences.service';

@Component({
  imports: [FormsModule, RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App implements OnInit, OnDestroy {
  readonly profiles = inject(LocalProfileService);
  readonly accounts = inject(LocalAccountService);
  readonly visualPreferences = inject(VisualPreferencesService);
  private readonly router = inject(Router);
  private readonly profileImages = inject(ProfileImageService);
  headerPhotoUrl: string | null = null;
  private headerImageRef: string | null = null;
  private readonly navigationSubscription: Subscription;
  authMode: 'register' | 'login' | null = null;
  authNickname = '';
  authPassword = '';
  authConfirm = '';
  showPasswords = false;
  keepConnected = true;
  authError = '';
  authBusy = false;
  private authTrigger: HTMLElement | null = null;
  get activeNickname(): string | null { return this.accounts.activeNickname ?? this.profiles.activeProfile?.username ?? null; }
  constructor() {
    this.navigationSubscription = this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => this.refreshHeaderPhoto());
  }
  ngOnInit(): void { this.refreshHeaderPhoto(); }
  ngOnDestroy(): void { this.navigationSubscription.unsubscribe(); this.clearHeaderPhoto(); }
  readonly usage = inject(TimeTrackingService);
  readonly notifications = inject(LegacyNotificationService);
  rarityLabel(rarity: AchievementRarity): string { return ({ common: 'Comum', uncommon: 'Incomum', rare: 'Rara', epic: 'Épica', legendary: 'Lendária', mythic: 'Mítica' })[rarity]; }
  rarityIcon(rarity: AchievementRarity): string { return ({ common: '◇', uncommon: '✧', rare: '✦', epic: '✺', legendary: '♛', mythic: '☼' })[rarity]; }
  openProfileMode(mode: 'create' | 'login'): void {
    this.authTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.authMode = mode === 'create' ? 'register' : 'login';
    this.authError = '';
    setTimeout(() => document.getElementById('account-nickname')?.focus());
  }
  @HostListener('document:amandoka-register')
  openRegistrationFromPage(): void { this.openProfileMode('create'); }
  closeAuth(): void {
    this.authMode = null; this.authError = ''; this.authPassword = ''; this.authConfirm = '';
    setTimeout(() => { if (this.authTrigger?.isConnected) this.authTrigger.focus(); this.authTrigger = null; });
  }
  @HostListener('document:keydown', ['$event'])
  handleAuthKeyboard(event: KeyboardEvent): void {
    if (!this.authMode) return;
    if (event.key === 'Escape') { event.preventDefault(); this.closeAuth(); return; }
    if (event.key !== 'Tab') return;
    const dialog = document.querySelector<HTMLElement>('.auth-dialog');
    const focusable = dialog ? [...dialog.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')] : [];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialog?.contains(document.activeElement))) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) {
      event.preventDefault(); first.focus();
    }
  }
  toggleAuthMode(): void { this.authMode = this.authMode === 'register' ? 'login' : 'register'; this.authError = ''; this.authPassword = ''; this.authConfirm = ''; }
  async submitAuth(): Promise<void> {
    if (!this.authMode || this.authBusy) return;
    this.authError = '';
    if (this.authMode === 'register' && this.authPassword !== this.authConfirm) { this.authError = 'As senhas não coincidem.'; return; }
    this.authBusy = true;
    try {
      if (this.authMode === 'register') await this.accounts.register(this.authNickname, this.authPassword, this.keepConnected);
      else await this.accounts.login(this.authNickname, this.authPassword, this.keepConnected);
      this.usage.startSession();
      const existing = this.profiles.profile;
      if (existing) this.profiles.activate();
      this.closeAuth();
      await this.router.navigate(['/perfil'], { queryParams: existing?.zodiacId ? {} : existing ? { mode: 'edit' } : { mode: 'create' } });
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      this.authError = code === 'nickname-invalid' ? 'Nickname inválido ou reservado. Escolha outro entre 2 e 24 caracteres.'
        : code === 'account-exists' ? 'Já existe uma conta local neste navegador. Entre com ela.'
          : code === 'password-invalid' ? 'Use uma senha com pelo menos 10 caracteres.'
            : 'Nickname ou senha incorretos.';
    } finally { this.authBusy = false; }
  }
  logout(): void { this.usage.endSession(); this.profiles.deactivate(); this.accounts.signOut(); void this.router.navigate(['/']); }
  private refreshHeaderPhoto(): void {
    const reference = this.profiles.activeProfile?.customImageRef ?? null;
    if (reference === this.headerImageRef) return;
    this.clearHeaderPhoto();
    this.headerImageRef = reference;
    if (reference) void this.profileImages.load(reference).then((image) => {
      if (this.headerImageRef === reference && image) this.headerPhotoUrl = URL.createObjectURL(image);
    }).catch(() => undefined);
  }
  private clearHeaderPhoto(): void {
    if (this.headerPhotoUrl) URL.revokeObjectURL(this.headerPhotoUrl);
    this.headerPhotoUrl = null;
    this.headerImageRef = null;
  }
}
