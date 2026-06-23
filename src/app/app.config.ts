import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Zoneless change detection — works natively with Signals (Angular 22+)
    provideZonelessChangeDetection(),
    // Router with View Transitions API + input binding
    provideRouter(routes, withComponentInputBinding(), withViewTransitions()),
    // Lazy-loaded Angular Material animations
    provideAnimationsAsync(),
    // HttpClient (needed by Supabase internals)
    provideHttpClient(withInterceptorsFromDi()),
  ],
};
