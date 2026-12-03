import { Component, signal } from '@angular/core';
import { form, metadata, required, schema } from '@angular/forms/signals';

import { WR_FIELD } from 'ngwr/form';
import { WrSchemaForm } from 'ngwr/schema-form';

interface Signup {
  readonly fullName: string;
  readonly plan: string;
}

const PLANS = [
  { value: 'starter', label: 'Starter' },
  { value: 'team', label: 'Team' },
  { value: 'enterprise', label: 'Enterprise' },
];

@Component({
  selector: 'ngwr-schema-form-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrSchemaForm],
  template: `<wr-schema-form [field]="signup" [columns]="2" />`,
})
export default class SchemaFormPreview {
  private readonly model = signal<Signup>({ fullName: '', plan: 'team' });

  protected readonly signup = form(
    this.model,
    schema<Signup>(path => {
      required(path.fullName, { message: 'Enter your name.' });
      metadata(path.fullName, WR_FIELD, () => ({ kind: 'input', placeholder: 'Ada Lovelace' }));
      metadata(path.plan, WR_FIELD, () => ({ kind: 'select', options: PLANS }));
    })
  );
}
