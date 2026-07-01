import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouterModule } from '@angular/router';
import { AppComponent } from './app.component';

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
