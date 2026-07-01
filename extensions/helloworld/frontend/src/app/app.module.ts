import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouterModule } from '@angular/router';
import { AppComponent } from './app.component';

// Dev-only shell: mounts the exposed extension module at the root so `npm start` serves the pages
// standalone. Provides a stub for the host-supplied REMOTE_DuploHttpClient token so the remote
// runs without the host (the host overrides this token at runtime).
@NgModule({
  declarations: [AppComponent],
  imports: [
    BrowserModule,
    RouterModule.forRoot([
      { path: '', loadChildren: () => import('./extension.module').then(m => m.Extension) },
    ]),
  ],
  providers: [
    { provide: 'REMOTE_DuploHttpClient', useValue: { get: () => ({ subscribe() {} }), post: () => ({ subscribe() {} }) } },
    { provide: 'REMOTE_UserSession', useValue: { tenant: { TenantId: 'dev' } } },
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
