import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CharacterService } from '../../core/characters/character.service';
import { CatalogDataService } from '../../core/services/catalog-data.service';
import { CharacterLibraryPage } from './character-library-page';

describe('CharacterLibraryPage', () => {
  it('renders the loaded library without requiring a user interaction', async () => {
    TestBed.configureTestingModule({
      imports: [CharacterLibraryPage],
      providers: [
        provideRouter([]),
        { provide: CharacterService, useValue: { list: vi.fn().mockResolvedValue([]) } },
        { provide: CatalogDataService, useValue: { loadBundle: vi.fn().mockResolvedValue({ catalogs: new Map(), locale: { locale: 'pt-BR', translations: {} } }) } },
      ],
    });
    const fixture = TestBed.createComponent(CharacterLibraryPage);
    fixture.detectChanges();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.querySelector('.library-empty')).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Carregando personagens');
  });
});
