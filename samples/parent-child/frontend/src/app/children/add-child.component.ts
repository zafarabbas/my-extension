import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ParentChildService } from '../parentchild.service';

// Create form in the platform 3-column `panel-form-accordion` layout. parentId comes from the nested route;
// the backend stamps Spec.ParentId.
@Component({
  selector: 'pc-add-child',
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
          <h4 class="font-weight-bolder">Add Child</h4>
          <p class="panel-content-title-sub-text text-muted">A child belongs to a parent. The agent echoes the note as a message.</p>
        </div>
        <div class="panel-content-form">
          <form name="AddChildForm" #f="ngForm" class="form form-vertical" (ngSubmit)="f.valid && submit()">
            <div class="form-container" form-group-errors #formGroupErrors showDetailsWhen="submitted">
              <form-field>
                <label class="element-label">Name *</label>
                <input type="text" class="form-control" name="name" [(ngModel)]="name"
                       required validation-state validation-errors minlength="2" maxlength="60"
                       pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$" />
              </form-field>
              <form-field>
                <label class="element-label">Note</label>
                <input type="text" class="form-control" name="note" [(ngModel)]="note" validation-state validation-errors />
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
            <small class="text-muted">A unique identifier for the child under this parent.</small></div>
          <div class="help-item"><p class="help-item-title">Note</p>
            <small class="text-muted">Optional; the agent echoes it into <code>result.message</code>.</small></div>
        </div>
      </div>
    </div>
  `,
})
export class AddChildComponent implements OnInit {
  name = '';
  note = '';
  saving = false;
  error = '';
  private parentId = '';

  constructor(private svc: ParentChildService, private router: Router, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.parentId = this.route.snapshot.params['parentId'];
  }

  submit(): void {
    this.saving = true;
    this.error = '';
    this.svc.createChild(this.parentId, this.name, this.note).subscribe({
      next: () => this.router.navigate(['..'], { relativeTo: this.route }),
      error: (e: any) => { this.saving = false; this.error = e?.error?.message || 'Failed to create child'; },
    });
  }

  cancel(): void {
    this.router.navigate(['..'], { relativeTo: this.route });
  }
}
