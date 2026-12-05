import { ErrorHandler, isDevMode, Provider, VERSION } from '@angular/core';
import { createErrorHandler, init } from '@sentry/angular';
import { APP_VERSION } from './app-version';

// Importé à la demande par main.ts : le SDK ne pèse pas sur le bundle initial.
export function initSentry(dsn: string): Provider[] {
  init({
    dsn,
    release: `historicauto-front@${APP_VERSION}`,
    environment: isDevMode() ? 'development' : 'production',
    integrations: [],
    tracesSampleRate: 0,
    // Le SDK ne remonte que la version majeure d'Angular ; l'étiquette donne la version exacte.
    initialScope: { tags: { 'angular.version': VERSION.full } },
  });

  return [{ provide: ErrorHandler, useValue: createErrorHandler() }];
}
