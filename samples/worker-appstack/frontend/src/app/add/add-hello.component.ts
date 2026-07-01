import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HelloService } from '../hello.service';

// Create form in the platform's 3-column `panel-form-accordion` layout: title+description (left), inputs
// (center), per-field help (right). The platform ships these column widths as an SCSS *mixin* that each
// host component @includes (it is NOT global CSS, and the published lib ships compiled CSS only) — so a
// remote must carry the layout rules in its own component `styles` (below). Fields use SharedFormsModule's
// `form-field` + validation directives; template-driven only.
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
          <h4 class="font-weight-bolder">Create Hello World</h4>
          <p class="panel-content-title-sub-text text-muted">
            Enter a name and the person's first / last name. The agent combines them into a full name.
          </p>
        </div>

        <div class="panel-content-form">
          <form name="AddHelloForm" #f="ngForm" class="form form-vertical" (ngSubmit)="f.valid && submit()">
            <div class="form-container" form-group-errors #formGroupErrors showDetailsWhen="submitted">
              <form-field>
                <label class="element-label">Name *</label>
                <input type="text" class="form-control" name="name" [(ngModel)]="name"
                       placeholder="e.g. greet-jane" required validation-state validation-errors
                       minlength="2" maxlength="60" pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$" />
              </form-field>
              <form-field>
                <label class="element-label">First Name *</label>
                <input type="text" class="form-control" name="firstName" [(ngModel)]="firstName"
                       placeholder="Jane" required validation-state validation-errors />
              </form-field>
              <form-field>
                <label class="element-label">Last Name *</label>
                <input type="text" class="form-control" name="lastName" [(ngModel)]="lastName"
                       placeholder="Doe" required validation-state validation-errors />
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
            <p class="help-item-title">Name</p>
            <small class="text-muted">A unique identifier for this Hello World resource.</small>
          </div>
          <div class="help-item">
            <p class="help-item-title">First / Last Name</p>
            <small class="text-muted">The provisioning agent concatenates these into <code>fullName</code>.</small>
          </div>
        </div>

      </div>
    </div>
  `,
})
export class AddHelloComponent {
  name = '';
  firstName = '';
  lastName = '';
  saving = false;
  error = '';

  constructor(private svc: HelloService, private router: Router, private route: ActivatedRoute) {}

  submit(): void {
    this.saving = true;
    this.error = '';
    this.svc.create(this.name, { firstName: this.firstName, lastName: this.lastName }).subscribe({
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
