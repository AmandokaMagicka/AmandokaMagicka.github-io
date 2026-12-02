import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { LocalProfileService } from './core/profile/local-profile.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('renders the application shell and home page', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const rendered = fixture.nativeElement as HTMLElement;
    expect(rendered.querySelector('.brand-copy strong')?.textContent).toContain('Amandoka');
    expect(rendered.querySelector('h1')?.textContent).toContain('A sua jornada');
  });

  it('navigates to the about page', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/sobre');
    fixture.detectChanges();
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent)
      .toContain('Um grimório em construção');
  });

  it('offers guest access actions and profile navigation without embedding a form', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const rendered = fixture.nativeElement as HTMLElement;
    expect(rendered.querySelector('.guest-actions')?.textContent).toContain('Entrar');
    expect(rendered.querySelector('.guest-actions')?.textContent).toContain('Criar conta');
    expect(rendered.querySelector('.primary-nav a[routerLink="/perfil"]')).not.toBeNull();
    expect(rendered.querySelector('form')).toBeNull();

  });

  it('keeps saved profiles separate from active sessions in the header', async () => {
    const fixture = TestBed.createComponent(App);
    const profiles = TestBed.inject(LocalProfileService);
    profiles.save('Morgana', 'neutral', undefined, { zodiacId: 'zodiac-leo' });
    profiles.deactivate();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const rendered = fixture.nativeElement as HTMLElement;
    expect(rendered.querySelector('.guest-actions')?.textContent).toContain('Entrar');
    expect(rendered.querySelector('.guest-actions')?.textContent).toContain('Criar conta');
    expect(rendered.querySelector('.user-menu')).toBeNull();
  });

  it('shows the active profile menu and logout preserves its saved data', async () => {
    const fixture = TestBed.createComponent(App);
    const profiles = TestBed.inject(LocalProfileService);
    const saved = profiles.save('Morgana', 'neutral', undefined, { zodiacId: 'zodiac-leo' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const rendered = fixture.nativeElement as HTMLElement;
    expect(rendered.querySelector('.user-menu')?.textContent).toContain('Morgana');
    expect(rendered.querySelector('.user-menu')?.textContent).toContain('Meu perfil');
    rendered.querySelector<HTMLButtonElement>('.user-menu nav button')?.click();
    fixture.detectChanges();
    expect(profiles.activeProfile).toBeNull();
    expect(profiles.profile).toEqual(saved);
    expect(rendered.querySelector('.guest-actions')?.textContent).toContain('Entrar');
    expect(rendered.querySelector('.guest-actions')?.textContent).toContain('Criar conta');
    expect(rendered.querySelector('.user-menu')).toBeNull();
  });

  it('navigates to the dice roller from the application shell', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/dados');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const rendered = fixture.nativeElement as HTMLElement;
    expect(rendered.querySelector('a[routerLink="/dados"]')?.textContent).toContain('Dados');
    expect(rendered.querySelector('h1')?.textContent).toContain('Dados & rolagens');
  });
});
