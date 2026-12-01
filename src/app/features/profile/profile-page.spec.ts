import { TestBed } from '@angular/core/testing';
import { ProfilePage } from './profile-page';
import { LocalProfileService } from '../../core/profile/local-profile.service';

describe('ProfilePage', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({ imports: [ProfilePage] }).compileComponents();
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
});
