import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { AppModule } from './app/app.module';

// Only used when serving the remote STANDALONE for local development (`npm start`).
// When the host consumes the remote it lazy-loads './Extension' directly and this bootstrap never runs.
platformBrowserDynamic().bootstrapModule(AppModule).catch(err => console.error(err));
