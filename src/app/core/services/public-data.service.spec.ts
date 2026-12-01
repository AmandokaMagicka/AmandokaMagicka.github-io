import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { PUBLIC_DATA_BASE_URL, PublicDataService } from './public-data.service';

describe('PublicDataService', () => {
  let service: PublicDataService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PUBLIC_DATA_BASE_URL, useValue: 'https://data.example.test/public/' },
      ],
    });
    service = TestBed.inject(PublicDataService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads a JSON resource from the explicitly configured base URL', async () => {
    const resultPromise = firstValueFrom(service.loadJson<{ label: string }>('rules/sample.json'));
    const request = http.expectOne('https://data.example.test/public/rules/sample.json');
    expect(request.request.method).toBe('GET');
    request.flush({ label: 'Fixture de teste local' });

    await expect(resultPromise).resolves.toEqual({ label: 'Fixture de teste local' });
  });

  it('rejects paths that are not relative JSON paths', () => {
    expect(() => service.loadJson('../private.json')).toThrow();
    expect(() => service.loadJson('https://other.test/file.json')).toThrow();
  });

  it('fails clearly when no public data repository is configured', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: PUBLIC_DATA_BASE_URL, useValue: null },
      ],
    });
    const unconfiguredService = TestBed.inject(PublicDataService);

    expect(() => unconfiguredService.loadJson('rules/sample.json'))
      .toThrow('A URL base para dados públicos ainda não foi configurada.');
  });
});
