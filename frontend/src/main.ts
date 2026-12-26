import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideIonicAngular } from '@ionic/angular/provide';
import { App } from './app/app';

bootstrapApplication(App, {
  providers: [provideIonicAngular({ mode: 'md' }), provideHttpClient()],
}).catch(console.error);
