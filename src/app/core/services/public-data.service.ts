import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';

/** Base URL for public JSON data; deliberately unset until a repository is selected. */
export const PUBLIC_DATA_BASE_URL = new InjectionToken<string | null>('PUBLIC_DATA_BASE_URL', {
  providedIn: 'root',
  factory: () => null,
});

@Injectable({ providedIn: 'root' })
export class PublicDataService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(PUBLIC_DATA_BASE_URL);
  private readonly document = inject(DOCUMENT);

  loadJson<T>(relativePath: string): Observable<T> {
    if (!this.baseUrl) {
      throw new Error('A URL base para dados públicos ainda não foi configurada.');
    }
    if (!/^[a-zA-Z0-9][a-zA-Z0-9/_-]*\.json$/.test(relativePath)) {
      throw new Error('Informe um caminho relativo válido para um arquivo JSON.');
    }

    const normalizedBaseUrl = this.baseUrl.replace(/\/+$/, '');
    return this.http.get<T>(`${normalizedBaseUrl}/${relativePath}`);
  }

  /** Catalog assets stay local by default; an explicitly approved base can host the same paths later. */
  loadCatalogJson<T>(relativePath: string): Observable<T> {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9/_-]*\.json$/.test(relativePath)) {
      throw new Error('Informe um caminho relativo válido para um catálogo JSON.');
    }
    const base = this.baseUrl?.replace(/\/+$/, '')
      ?? new URL('data/', this.document.baseURI).toString().replace(/\/+$/, '');
    return this.http.get<T>(`${base}/${relativePath}`);
  }
}
