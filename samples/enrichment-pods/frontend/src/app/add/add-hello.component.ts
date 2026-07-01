import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HelloService } from '../hello.service';

// Create form in the platform's 3-column `panel-form-accordion` layout.
@Component({
  selector: 'hw-add',
  styles: [`
    :host { display: block; }
    .panel-form-accordion { background: #fff; padding: 1.25rem 0 1rem 1.5rem; }
    .panel-content-title { width: 265px; min-width: 265px; }
    .panel-content-title-sub-text { max-width: 220px; }
    .panel-content-form { max-width: 768px; flex: 1 1 auto; margin: 0 1rem; padding: 0 1rem; }
    .panel-content-sidenav { width: 265px; min-width: 265px; margin-left: 2rem; }
    .panel-content-sidenav .help-item { padding-bottom: 1rem; }
    .panel-content-sidenav .help-item-title { margin: 0; font-weight: 600; font-size: 0.9rem; }
  `],
  template: `
    <div class="card panel-form-accordion">
      <div class="d-flex justify-content-between">

        <div class="panel-content-title">
          <h4 class="font-weight-bolder">Create MinIO</h4>
          <p class="panel-content-title-sub-text text-muted">
            Deploys a MinIO Deployment + Service (no ingress) into the selected Kubernetes scope's namespace.
          </p>
        </div>

        <div class="panel-content-form">
          <form name="AddMinioForm" #f="ngForm" class="form form-vertical" (ngSubmit)="f.valid && submit()">
            <div class="form-container" form-group-errors #formGroupErrors showDetailsWhen="submitted">
              <form-field>
                <label class="element-label">Name *</label>
                <input type="text" class="form-control" name="name" [(ngModel)]="name"
                       placeholder="e.g. minio-dev" required validation-state validation-errors
                       minlength="2" maxlength="60" pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$" />
              </form-field>
              <form-field>
                <label class="element-label">Kubernetes Scope ID *</label>
                <input type="text" class="form-control" name="scopeId" [(ngModel)]="scopeId"
                       placeholder="the eks scope id" required validation-state validation-errors />
              </form-field>
              <form-field>
                <label class="element-label">Namespace *</label>
                <input type="text" class="form-control" name="namespace" [(ngModel)]="namespace"
                       required validation-state validation-errors />
              </form-field>
              <form-field>
                <label class="element-label">Image</label>
                <input type="text" class="form-control" name="image" [(ngModel)]="image" />
              </form-field>
              <form-field>
                <label class="element-label">Root User</label>
                <input type="text" class="form-control" name="rootUser" [(ngModel)]="rootUser" />
              </form-field>
              <form-field>
                <label class="element-label">Root Password</label>
                <input type="password" class="form-control" name="rootPassword" [(ngModel)]="rootPassword" />
              </form-field>
              <form-field>
                <label class="element-label">Replicas</label>
                <input type="number" class="form-control" name="replicas" [(ngModel)]="replicas" min="1" />
              </form-field>

              <div class="alert alert-danger" *ngIf="error">{{ error }}</div>

              <div class="d-flex justify-content-end mt-1">
                <button type="button" class="btn btn-outline-secondary mr-1" (click)="cancel()">Cancel</button>
                <button type="submit" class="btn btn-primary" [disabled]="saving">Provision</button>
              </div>
            </div>
          </form>
        </div>

        <div class="panel-content-sidenav">
          <div class="help-item">
            <p class="help-item-title">Kubernetes Scope</p>
            <small class="text-muted">The cluster credentials the agent uses to <code>kubectl apply</code> MinIO.</small>
          </div>
          <div class="help-item">
            <p class="help-item-title">Namespace</p>
            <small class="text-muted">Where the Deployment + Service are created.</small>
          </div>
        </div>

      </div>
    </div>
  `,
})
export class AddHelloComponent {
  name = '';
  scopeId = '';
  namespace = 'dev01-gk';
  image = 'quay.io/minio/minio:RELEASE.2025-04-22T22-12-26Z';
  rootUser = 'minioadmin';
  rootPassword = 'minioadmin123';
  replicas = 1;
  saving = false;
  error = '';

  constructor(private svc: HelloService, private router: Router, private route: ActivatedRoute) {}

  submit(): void {
    this.saving = true;
    this.error = '';
    this.svc.create(this.name, {
      scopeIds: this.scopeId ? [this.scopeId] : [],
      namespace: this.namespace,
      image: this.image,
      rootUser: this.rootUser,
      rootPassword: this.rootPassword,
      replicas: this.replicas,
    }).subscribe({
      next: () => this.router.navigate(['..'], { relativeTo: this.route }),
      error: (e: any) => {
        this.saving = false;
        this.error = e?.error?.message || 'Failed to create resource';
      },
    });
  }

  cancel(): void {
    this.router.navigate(['..'], { relativeTo: this.route });
  }
}
