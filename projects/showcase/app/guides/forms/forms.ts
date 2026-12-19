import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  DocCodeComponent,
  DocNgtrueComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSeeAlsoComponent,
  type DocSeeAlsoLink,
} from '#core/components';

/** The forms guide: how ngwr controls bind to each kind of Angular form. */
@Component({
  selector: 'ngwr-gs-forms-page',
  templateUrl: './forms.html',
  imports: [
    RouterLink,
    DocPageComponent,
    DocSectionComponent,
    DocCodeComponent,
    DocNgtrueComponent,
    DocSeeAlsoComponent,
  ],
})
export default class FormsGuidePage {
  protected readonly snippets = {
    signal: `import { Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { WrFormField } from 'ngwr/form';
import { WrOption, WrSelect } from 'ngwr/select';

@Component({
  imports: [FormField, WrFormField, WrSelect, WrOption],
  template: \`
    <wr-form-field label="Plan" required>
      <wr-select [formField]="order.plan">
        <wr-option value="free">Free</wr-option>
        <wr-option value="pro">Pro</wr-option>
      </wr-select>
    </wr-form-field>
  \`,
})
export class Order {
  private readonly model = signal({ plan: '' });

  protected readonly order = form(this.model, path => {
    required(path.plan, { message: 'Pick a plan.' });
  });
}`,

    rules: `import { form, required } from '@angular/forms/signals';
import { wrMatches, wrNotBlank } from 'ngwr/validators';

protected readonly account = form(this.model, path => {
  wrNotBlank(path.name);
  required(path.password);
  required(path.confirm);
  wrMatches(path.confirm, path.password, { message: 'The passwords differ.' });
});`,

    classic: `<form [formGroup]="form">
  <wr-select formControlName="plan">…</wr-select>
</form>

<wr-select [formControl]="plan">…</wr-select>

<wr-select [(ngModel)]="plan">…</wr-select>`,

    validatorsTemplate: `<!-- The FormControl gets a required error; the field draws the asterisk. -->
<wr-form-field label="Plan" required>
  <wr-select formControlName="plan" required>…</wr-select>
</wr-form-field>`,

    formError: `<wr-form-field label="Handle" required>
  <input wrInput formControlName="handle" />
  <wr-form-error key="required">Pick a handle.</wr-form-error>
</wr-form-field>`,

    focusInvalid: `private readonly injector = inject(Injector);
private readonly formEl = viewChild.required<ElementRef<HTMLElement>>('formEl');

protected async save(): Promise<void> {
  const sent = await submit(this.order, async () => this.api.save(this.model()));
  if (!sent) void wrFocusFirstInvalid(this.formEl().nativeElement, { injector: this.injector });
}`,

    serverError: `import { Component, inject, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { WrButton } from 'ngwr/button';
import { WrDialogRef } from 'ngwr/dialog';
import { WrFormField } from 'ngwr/form';
import { WrInput } from 'ngwr/input';

@Component({
  imports: [FormField, WrButton, WrFormField, WrInput],
  template: \`
    <wr-form-field label="Email" required>
      <input wrInput [formField]="account.email" />
    </wr-form-field>
    <button wr-btn type="button" (click)="save()">Save</button>
  \`,
})
export class AccountDialog {
  private readonly api = inject(AccountApi);
  private readonly ref = inject(WrDialogRef);
  private readonly model = signal({ email: '' });

  protected readonly account = form(this.model, path => {
    required(path.email, { message: 'Enter an email.' });
  });

  constructor() {
    this.ref.keepOpenWhile(this.account().submitting);
  }

  protected async save(): Promise<void> {
    const sent = this.model();
    const saved = await submit(this.account, async () => {
      // 'That email is taken.', or null when the server accepted it
      const refusal = await this.api.save(sent);
      return refusal ? [{ kind: 'server', fieldTree: this.account.email, message: refusal }] : undefined;
    });
    if (saved) this.ref.close(sent);
  }
}`,

    saves: `import { Component, effect, inject, signal, untracked } from '@angular/core';
import { FormField, disabled, form, required, submit } from '@angular/forms/signals';
import { WrAlert } from 'ngwr/alert';
import { WrButton } from 'ngwr/button';
import { WrDialogRef } from 'ngwr/dialog';
import { WrFormField } from 'ngwr/form';
import { WrInput } from 'ngwr/input';
import { wrAction } from 'ngwr/utils/async';

@Component({
  imports: [FormField, WrAlert, WrButton, WrFormField, WrInput],
  template: \`
    <wr-form-field label="Name" required>
      <input wrInput [formField]="profile.name" />
    </wr-form-field>
    <button wr-btn type="button" [loading]="save.loading()" (click)="send()">Save</button>
    @if (save.status() === 'success') {
      <wr-alert type="success">Saved</wr-alert>
    }
  \`,
})
export class ProfileDialog {
  private readonly api = inject(ProfileApi);
  private readonly ref = inject(WrDialogRef);
  private readonly model = signal({ name: '' });

  // Resolves the server's refusal, or null when it accepted the save.
  protected readonly save = wrAction((profile: Profile) => this.api.save(profile));

  protected readonly profile = form(this.model, path => {
    required(path.name, { message: 'Enter a name.' });
    disabled(path, () => this.save.loading());
  });

  constructor() {
    this.ref.keepOpenWhile(this.profile().submitting);

    // A new edit puts the form back to its resting state.
    effect(() => {
      this.model();
      untracked(() => {
        if (this.save.status() === 'success') this.save.reset();
      });
    });
  }

  protected async send(): Promise<void> {
    const sent = this.model();
    await submit(this.profile, async () => {
      const refusal = await this.save.run(sent);
      if (this.save.status() === 'error') {
        return { kind: 'server', fieldTree: this.profile, message: 'Could not save. Try again.' };
      }
      return refusal ? [{ kind: 'server', fieldTree: this.profile.name, message: refusal }] : undefined;
    });
  }
}`,

    catalog: `// app.config.ts: one message per error key, for every field
provideWrI18nStaticLoader({
  en: {
    validation: {
      required: 'This field is required.',
      minlength: 'Minimum length is {{requiredLength}}.',
      min: 'Enter {{min}} or more.',
    },
  },
}),`,

    schema: `import { form, metadata, required } from '@angular/forms/signals';
import { WR_FIELD } from 'ngwr/form';
import { WrSchemaForm } from 'ngwr/schema-form';

protected readonly signup = form(this.model, path => {
  required(path.name, { message: 'Enter your name.' });
  metadata(path.name, WR_FIELD, () => ({ kind: 'input', label: 'Name' }));
  metadata(path.plan, WR_FIELD, () => ({ kind: 'select', label: 'Plan', options: PLANS }));
});`,

    schemaTemplate: `<wr-schema-form [field]="signup" [columns]="2" />`,
  };

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Component', title: 'WrFormField', url: ['/reference/components', 'form-field'] },
    { kind: 'Component', title: 'WrSchemaForm', url: ['/reference/components', 'schema-form'] },
    { kind: 'Validator', title: 'WrValidators', url: ['/reference', 'validators'] },
    { kind: 'Guide', title: 'Translations', url: ['/guides', 'translations'] },
  ];
}
