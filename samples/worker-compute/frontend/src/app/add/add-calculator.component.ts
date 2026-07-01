import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CalculatorService } from '../calculator.service';

@Component({
  selector: 'calc-add',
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
          <h4 class="font-weight-bolder">Create Calculator</h4>
          <p class="panel-content-title-sub-text text-muted">
            Enter two numbers. A background worker computes their sum and product.
          </p>
        </div>

        <div class="panel-content-form">
          <form name="AddCalcForm" #f="ngForm" class="form form-vertical" (ngSubmit)="f.valid && submit()">
            <div class="form-container" form-group-errors #formGroupErrors showDetailsWhen="submitted">
              <form-field>
                <label class="element-label">Name *</label>
                <input type="text" class="form-control" name="name" [(ngModel)]="name"
                       placeholder="e.g. calc-1" required validation-state validation-errors
                       minlength="2" maxlength="60" pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$" />
              </form-field>
              <form-field>
                <label class="element-label">A *</label>
                <input type="number" class="form-control" name="a" [(ngModel)]="a"
                       required validation-state validation-errors step="any" />
              </form-field>
              <form-field>
                <label class="element-label">B *</label>
                <input type="number" class="form-control" name="b" [(ngModel)]="b"
                       required validation-state validation-errors step="any" />
              </form-field>

              <div class="alert alert-danger" *ngIf="error">{{ error }}</div>

              <div class="d-flex justify-content-end mt-1">
                <button type="button" class="btn btn-outline-secondary mr-1" (click)="cancel()">Cancel</button>
                <button type="submit" class="btn btn-primary" [disabled]="saving">Create</button>
              </div>
            </div>
          </form>
        </div>

        <div class="panel-content-sidenav">
          <div class="help-item">
            <p class="help-item-title">A / B</p>
            <small class="text-muted">The worker computes <code>sum = A + B</code> and <code>product = A * B</code>.</small>
          </div>
        </div>

      </div>
    </div>
  `,
})
export class AddCalculatorComponent {
  name = '';
  a = 0;
  b = 0;
  saving = false;
  error = '';

  constructor(private svc: CalculatorService, private router: Router, private route: ActivatedRoute) {}

  submit(): void {
    this.saving = true;
    this.error = '';
    this.svc.create(this.name, { a: Number(this.a), b: Number(this.b) }).subscribe({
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
