import { TestBed } from '@angular/core/testing';
import { ProfilePage } from './profile-page';
import { LocalProfileService } from '../../core/profile/local-profile.service';
import { LocalStorageService } from '../../core/storage/local-storage.service';
import { PROFILE_IMAGE_REPOSITORY, ProfileImageRepository } from '../../core/profile/profile-image.service';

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
      providers: [{ provide: PROFILE_IMAGE_REPOSITORY, useValue: imageRepository }],
    }).compileComponents();
  });

  it('validates the username and creates a profile through the form', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    fixture.componentInstance.username = 'A';
    fixture.componentInstance.save();
    expect(fixture.componentInstance.errors.username).toBeTruthy();

    fixture.componentInstance.username = 'Morgana';
    fixture.componentInstance.save();
    expect(TestBed.inject(LocalProfileService).profile?.username).toBe('Morgana');
    expect(fixture.componentInstance.profile?.createdAt).toBeTruthy();
  });

  it('requires confirmation before deleting the profile', () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const service = TestBed.inject(LocalProfileService);
    service.save('Morgana', 'moon');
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

  it('renders every catalog option and keeps custom image bytes in IndexedDB behind a LocalStorage reference', async () => {
    const objectUrl = vi.fn().mockReturnValue('blob:profile-preview');
    const revokeObjectUrl = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: objectUrl, revokeObjectURL: revokeObjectUrl });
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.avatar-choice')).toHaveLength(39);

    const imageBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0]);
    const image = new File([imageBytes], 'portrait.png', { type: 'image/png' });
    fixture.componentInstance.username = 'Morgana';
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
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    fixture.componentInstance.username = 'Morgana';
    await fixture.componentInstance.save();
    const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0])], 'cover.png', { type: 'image/png' });
    await fixture.componentInstance.selectCover({ target: { files: [png] } } as unknown as Event);
    await fixture.componentInstance.save();
    fixture.detectChanges();
    const profile = TestBed.inject(LocalProfileService).profile;
    expect(profile?.coverImageRef).toBeTruthy();
    expect(imageRepository.values.get(profile!.coverImageRef!)).toBe(png);
    expect(localStorage.getItem('amandoka-magicka.local-profile')).not.toContain('137,80,78,71');
    expect(fixture.nativeElement.querySelector('.cover-photo')).not.toBeNull();
  });
});
