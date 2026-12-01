import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { PUBLIC_DATA_BASE_URL } from './core/services/public-data.service';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    { provide: PUBLIC_DATA_BASE_URL, useValue: null },
    provideRouter(routes)
  ]
};
