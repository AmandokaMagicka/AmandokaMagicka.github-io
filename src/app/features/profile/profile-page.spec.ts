import { TestBed } from '@angular/core/testing';
import { ProfilePage } from './profile-page';
import { LocalProfileService } from '../../core/profile/local-profile.service';
import { LocalStorageService } from '../../core/storage/local-storage.service';
import { PROFILE_IMAGE_REPOSITORY, ProfileImageRepository } from '../../core/profile/profile-image.service';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Location } from '@angular/common';
import { of } from 'rxjs';
import { MAJOR_ARCANA_AVATARS } from '../../core/profile/profile-avatars';

class TestImageRepository implements ProfileImageRepository {
  readonly values = new Map<string, Blob>();
  async put(id: string, image: Blob): Promise<void> { this.values.set(id, image); }
  async get(id: string): Promise<Blob | null> { return this.values.get(id) ?? null; }
  async delete(id: string): Promise<void> { this.values.delete(id); }
}

describe('ProfilePage', () => {
  let imageRepository: TestImageRepository;
  beforeEach(async () => {
    localStorage.clear();
    imageRepository = new TestImageRepository();
    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: Location, useValue: { back: vi.fn() } },
        { provide: PROFILE_IMAGE_REPOSITORY, useValue: imageRepository },
      ],
    }).compileComponents();
  });

  it('provides an original labeled illustration for every Major Arcana card', () => {
    const page = TestBed.createComponent(ProfilePage).componentInstance;
    const illustrations = MAJOR_ARCANA_AVATARS.map(({ id }) => page.sampleArt(id));
    expect(illustrations).toHaveLength(22);
    expect(illustrations.every((art) => art !== null && art.src.endsWith('.png') && art.number)).toBe(true);
    expect(illustrations.map((art) => art?.number)).toEqual(['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI']);
  });

  it('validates the username and creates a profile through the form', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.componentInstance.mode = 'create';
    fixture.detectChanges();
    fixture.componentInstance.username = 'A';
    fixture.componentInstance.save();
    expect(fixture.componentInstance.errors.username).toBeTruthy();

    fixture.componentInstance.username = 'Morgana';
    fixture.componentInstance.pendingSymbols.zodiacId = 'zodiac-leo';
    fixture.componentInstance.save();
    expect(TestBed.inject(LocalProfileService).profile?.username).toBe('Morgana');
    expect(fixture.componentInstance.profile?.createdAt).toBeTruthy();
  });

  it('does not show creation automatically and requires a zodiac sign before creating', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    fixture.componentInstance.mode = 'create';
    fixture.componentInstance.username = 'Morgana';
    fixture.detectChanges();
    await fixture.componentInstance.save();
    expect(fixture.componentInstance.errors.zodiac).toBeTruthy();
    expect(TestBed.inject(LocalProfileService).profile).toBeNull();
    fixture.componentInstance.pendingSymbols.zodiacId = 'zodiac-leo';
    await fixture.componentInstance.save();
    expect(TestBed.inject(LocalProfileService).profile?.zodiacId).toBe('zodiac-leo');
  });

  it('deactivates without deleting the saved local profile', () => {
    const service = TestBed.inject(LocalProfileService);
    const saved = service.save('Morgana', 'neutral', undefined, { zodiacId: 'zodiac-leo' });
    service.deactivate();
    expect(service.activeProfile).toBeNull();
    expect(service.profile).toEqual(saved);
    expect(localStorage.getItem('amandoka-magicka.local-profile')).toContain('Morgana');
    expect(service.activate()).toEqual(saved);
  });

  it('requires confirmation before deleting the profile', () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const service = TestBed.inject(LocalProfileService);
    service.save('Morgana', 'neutral', undefined, { zodiacId: 'zodiac-leo' });
    fixture.componentInstance.ngOnInit();
    const confirmation = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fixture.componentInstance.deleteProfile();
    expect(service.profile).not.toBeNull();
    confirmation.mockReturnValue(true);
    fixture.componentInstance.deleteProfile();
    expect(service.profile).toBeNull();
    confirmation.mockRestore();
  });

  it('rejects reserved nicknames with a different sarcastic message on consecutive attempts', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    fixture.componentInstance.username = 'Amandoka';
    fixture.componentInstance.pendingSymbols.zodiacId = 'zodiac-leo';
    await fixture.componentInstance.save();
    const firstMessage = fixture.componentInstance.reservedMessage;
    expect(firstMessage).toBeTruthy();
    expect(fixture.componentInstance.reservedExplanation).toBe('Este nickname é reservado exclusivamente à Criadora. Escolha outro nome.');
    expect(TestBed.inject(LocalProfileService).profile).toBeNull();

    fixture.componentInstance.clearErrors();
    await fixture.componentInstance.save();
    expect(fixture.componentInstance.reservedMessage).not.toBe(firstMessage);
    random.mockRestore();
  });

  it('shows the migrated exclusive creator title and preserves it when the profile is edited', async () => {
    const storage = TestBed.inject(LocalStorageService);
    storage.set('amandoka-magicka.local-profile', {
      username: 'Amandoka', avatar: 'moon', createdAt: '2025-04-03T12:00:00.000Z',
    });
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.creator-badge')?.textContent).toContain('Criadora');

    fixture.componentInstance.username = 'Amandoka';
    await fixture.componentInstance.save();
    expect(fixture.componentInstance.profile?.creatorIdentity).toBe('creator');
    expect(fixture.nativeElement.querySelector('.creator-badge')).not.toBeNull();
  });

  it('keeps custom image bytes in IndexedDB behind a LocalStorage reference', async () => {
    const objectUrl = vi.fn().mockReturnValue('blob:profile-preview');
    const revokeObjectUrl = vi.fn();
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: objectUrl, revokeObjectURL: revokeObjectUrl }));
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.mode = 'create';
    fixture.componentInstance.creationStep = 2;
    fixture.detectChanges();
    expect(fixture.componentInstance.mode).toBe('create');
    expect(fixture.componentInstance.storedProfile).toBeNull();

    const imageBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0]);
    const image = new File([imageBytes], 'portrait.png', { type: 'image/png' });
    fixture.componentInstance.username = 'Morgana';
    fixture.componentInstance.pendingSymbols.zodiacId = 'zodiac-leo';
    await fixture.componentInstance.selectImage({ target: { files: [image] } } as unknown as Event);
    expect(fixture.componentInstance.imagePreviewUrl).toBe('blob:profile-preview');
    await fixture.componentInstance.save();

    const profile = TestBed.inject(LocalProfileService).profile;
    expect(profile?.avatarSource).toBe('custom');
    expect(profile?.customImageRef).toBeTruthy();
    expect(imageRepository.values.get(profile!.customImageRef!)).toBe(image);
    const storedProfile = localStorage.getItem('amandoka-magicka.local-profile') ?? '';
    expect(storedProfile).toContain(profile!.customImageRef!);
    expect(storedProfile).not.toContain('portrait.png');
    expect(storedProfile).not.toContain('137,80,78,71');

    const firstImageRef = profile!.customImageRef!;
    const replacement = new File([new Uint8Array([255, 216, 255, 0])], 'replacement.jpg', { type: 'image/jpeg' });
    await fixture.componentInstance.selectImage({ target: { files: [replacement] } } as unknown as Event);
    await fixture.componentInstance.save();
    const replacedProfile = TestBed.inject(LocalProfileService).profile;
    expect(replacedProfile?.customImageRef).not.toBe(firstImageRef);
    expect(imageRepository.values.has(firstImageRef)).toBe(false);
    const oldImageRef = replacedProfile!.customImageRef!;

    fixture.destroy();
    const restoredFixture = TestBed.createComponent(ProfilePage);
    restoredFixture.detectChanges();
    await restoredFixture.whenStable();
    await vi.waitFor(() => expect(restoredFixture.componentInstance.imagePreviewUrl).toBe('blob:profile-preview'));
    expect(restoredFixture.componentInstance.imageSource).toBe('custom');

    await restoredFixture.componentInstance.removeCustomImage();
    expect(TestBed.inject(LocalProfileService).profile?.avatarSource).toBe('preset');
    expect(imageRepository.values.has(oldImageRef)).toBe(false);
    expect(revokeObjectUrl).toHaveBeenCalled();
    restoredFixture.destroy();
    vi.unstubAllGlobals();
  });

  it('stores a custom cover in IndexedDB and persists only its reference on the profile', async () => {
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: vi.fn().mockReturnValue('blob:cover-preview'), revokeObjectURL: vi.fn() }));
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    fixture.componentInstance.username = 'Morgana';
    fixture.componentInstance.mode = 'create';
    fixture.componentInstance.pendingSymbols.zodiacId = 'zodiac-leo';
    await fixture.componentInstance.save();
    const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0])], 'cover.png', { type: 'image/png' });
    await fixture.componentInstance.selectCover({ target: { files: [png] } } as unknown as Event);
    await fixture.componentInstance.save();
    fixture.componentInstance.mode = 'view';
    fixture.detectChanges();
    const profile = TestBed.inject(LocalProfileService).profile;
    expect(profile?.coverImageRef).toBeTruthy();
    expect(imageRepository.values.get(profile!.coverImageRef!)).toBe(png);
    expect(localStorage.getItem('amandoka-magicka.local-profile')).not.toContain('137,80,78,71');
    expect(fixture.componentInstance.coverPreviewUrl).toBe('blob:cover-preview');
    fixture.destroy();
    vi.unstubAllGlobals();
  });
});
