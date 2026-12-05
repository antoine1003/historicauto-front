import { Provider } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { environment } from './environments/environment';

async function sentryProviders(): Promise<Provider[]> {
  if (!environment.sentryDsn) {
    return [];
  }

  try {
    const { initSentry } = await import('./app/core/sentry');
    return initSentry(environment.sentryDsn);
  } catch (err) {
    // Le suivi des erreurs ne doit jamais empêcher l'application de démarrer.
    console.error(err);
    return [];
  }
}

sentryProviders()
  .then((providers) =>
    bootstrapApplication(App, { providers: [...appConfig.providers, ...providers] }),
  )
  .catch((err) => console.error(err));
