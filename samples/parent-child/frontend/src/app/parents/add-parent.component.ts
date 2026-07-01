import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ParentChildService } from '../parentchild.service';

// Create form in the platform 3-column `panel-form-accordion` layout (title | inputs | help). The column
// widths are a host SCSS mixin (not global / not in the published lib), so a remote carries them in its own
// component `styles`. Fields use SharedFormsModule's form-field + validation; template-driven only.
@Component({
  selector: 'pc-add-parent',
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
          <h4 class="font-weight-bolder">Create Parent</h4>
          <p class="panel-content-title-sub-text text-muted">A parent owns many children. The agent derives a slug from the title.</p>
        </div>
        <div class="panel-content-form">
          <form name="AddParentForm" #f="ngForm" class="form form-vertical" (ngSubmit)="f.valid && submit()">
            <div class="form-container" form-group-errors #formGroupErrors showDetailsWhen="submitted">
              <form-field>
                <label class="element-label">Name *</label>
                <input type="text" class="form-control" name="name" [(ngModel)]="name"
                       required validation-state validation-errors minlength="2" maxlength="60"
                       pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$" />
              </form-field>
              <form-field>
                <label class="element-label">Title *</label>
                <input type="text" class="form-control" name="title" [(ngModel)]="title"
                       required validation-state validation-errors />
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
          <div class="help-item"><p class="help-item-title">Name</p>
            <small class="text-muted">A unique identifier for the parent.</small></div>
          <div class="help-item"><p class="help-item-title">Title</p>
            <small class="text-muted">Human-readable title; the agent slugifies it into <code>result.slug</code>.</small></div>
        </div>
      </div>
    </div>
  `,
})
export class AddParentComponent {
  name = '';
  title = '';
  saving = false;
  error = '';

  constructor(private svc: ParentChildService, private router: Router, private route: ActivatedRoute) {}

  submit(): void {
    this.saving = true;
    this.error = '';
    this.svc.createParent(this.name, this.title).subscribe({
      next: () => this.router.navigate(['..'], { relativeTo: this.route }),
      error: (e: any) => { this.saving = false; this.error = e?.error?.message || 'Failed to create parent'; },
    });
  }

  cancel(): void {
    this.router.navigate(['..'], { relativeTo: this.route });
  }
}
