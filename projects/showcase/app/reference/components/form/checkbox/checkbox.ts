import { Component, computed, signal } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';

import { type WrCheckboxSize, WrCheckbox, WrCheckboxGroup } from 'ngwr/checkbox';

import CheckboxPreview from './checkbox.preview';

import {
  DocApiComponent,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-checkbox-page',
  templateUrl: './checkbox.html',
  imports: [
    CheckboxPreview,
    DocOverviewComponent,
    FormsModule,
    ReactiveFormsModule,
    WrCheckbox,
    WrCheckboxGroup,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class CheckboxComponent {
  protected readonly agree = signal(true);
  protected readonly features = signal<string[]>(['autosave']);

  protected readonly sizes: readonly WrCheckboxSize[] = ['sm', 'md', 'lg'];

  protected readonly snippets = {
    standalone: `<wr-checkbox [(checked)]="agree">I agree</wr-checkbox>`,
    group: `<wr-checkbox-group [(value)]="features">
  <wr-checkbox checkboxValue="autosave">Autosave</wr-checkbox>
  <wr-checkbox checkboxValue="notifications">Notifications</wr-checkbox>
  <wr-checkbox checkboxValue="darkmode">Dark mode</wr-checkbox>
</wr-checkbox-group>`,
    sizes: `<wr-checkbox size="sm" [(checked)]="agree">Small</wr-checkbox>
<wr-checkbox size="lg" [(checked)]="agree">Large</wr-checkbox>`,
    disabled: `<wr-checkbox [disabled]="true">Disabled</wr-checkbox>
<wr-checkbox [readonly]="true">Read-only</wr-checkbox>`,
    forms: `<!-- Signal Forms -->
<wr-checkbox [formField]="form.agree">I agree</wr-checkbox>

<!-- Reactive forms -->
<form [formGroup]="form">
  <wr-checkbox formControlName="agree">I agree to the terms</wr-checkbox>
  <wr-checkbox-group formControlName="features">
    <wr-checkbox checkboxValue="autosave">Autosave</wr-checkbox>
    <wr-checkbox checkboxValue="notifications">Notifications</wr-checkbox>
  </wr-checkbox-group>
</form>

<!-- Template-driven -->
<wr-checkbox [(ngModel)]="agree" name="agree">I agree</wr-checkbox>`,
    formsTs: `import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { WrCheckbox, WrCheckboxGroup } from 'ngwr/checkbox';

@Component({
  imports: [ReactiveFormsModule, WrCheckbox, WrCheckboxGroup],
  templateUrl: './my.html',
})
export class MyComponent {
  protected readonly form = new FormGroup({
    agree: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
    features: new FormControl<string[]>(['autosave'], { nonNullable: true }),
  });
}`,
    indeterminate: `<wr-checkbox [checked]="allChecked()" (checkedChange)="toggleAll()" [indeterminate]="someChecked()">
  Select all
</wr-checkbox>
@for (p of permItems; track p) {
  <wr-checkbox [checked]="perms().includes(p)" (checkedChange)="togglePerm(p)">{{ p }}</wr-checkbox>
}`,
  };

  /** Reactive-forms demo — `formControlName` on the checkbox and on the group. */
  // Bound so the lint rule's unbound-method check stays satisfied.
  private readonly requiredTrue = Validators.requiredTrue.bind(Validators);
  protected readonly reactiveForm = new FormGroup({
    agree: new FormControl(false, { nonNullable: true, validators: [this.requiredTrue] }),
    features: new FormControl<string[]>(['autosave'], { nonNullable: true }),
  });

  protected readonly permItems = ['read', 'write', 'delete'] as const;
  protected readonly perms = signal<readonly string[]>(['read']);
  protected readonly allChecked = computed(() => this.perms().length === this.permItems.length);
  protected readonly someChecked = computed(() => this.perms().length > 0 && !this.allChecked());

  protected toggleAll(): void {
    this.perms.set(this.allChecked() ? [] : [...this.permItems]);
  }

  protected togglePerm(p: string): void {
    const s = this.perms();
    this.perms.set(s.includes(p) ? s.filter(x => x !== p) : [...s, p]);
  }

  protected readonly api = API.WrCheckbox;

  protected readonly groupApi = API.WrCheckboxGroup;
}
