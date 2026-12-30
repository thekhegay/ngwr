import { Component, type ElementRef, Injector, inject, signal, viewChild } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';

import { WrButton } from 'ngwr/button';
import { WrCollapse } from 'ngwr/collapse';
import { WrFormField } from 'ngwr/form';
import { WrInput } from 'ngwr/input';
import { wrFocusFirstInvalid } from 'ngwr/utils';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSeeAlsoComponent,
  type DocSeeAlsoLink,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-utl-wr-focus-first-invalid-page',
  templateUrl: './wr-focus-first-invalid.html',
  imports: [
    FormField,
    WrButton,
    WrCollapse,
    WrFormField,
    WrInput,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
    DocSeeAlsoComponent,
  ],
})
export default class WrFocusFirstInvalidPage {
  private readonly injector = inject(Injector);
  private readonly demo = viewChild.required<ElementRef<HTMLElement>>('demo');

  private readonly model = signal({ name: '', email: '' });
  protected readonly company = form(this.model, path => {
    required(path.name, { message: 'Enter the company name.' });
    required(path.email, { message: 'Enter the billing email.' });
  });

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const sent = await submit(this.company, () => Promise.resolve(undefined));
    if (!sent) void wrFocusFirstInvalid(this.demo().nativeElement, { injector: this.injector, reveal: true });
  }

  protected readonly revealHtml = `<form #demo novalidate (submit)="save($event)">
  <wr-collapse title="Company">
    <wr-form-field label="Company name" required>
      <input wrInput [formField]="company.name" />
    </wr-form-field>
  </wr-collapse>
  <wr-collapse title="Billing">
    <wr-form-field label="Billing email" required>
      <input wrInput type="email" [formField]="company.email" />
    </wr-form-field>
  </wr-collapse>
  <button wr-btn type="submit">Save</button>
</form>`;

  protected readonly revealTs = `async save(event: Event): Promise<void> {
  event.preventDefault();
  const sent = await submit(this.company, async () => this.api.save(this.model()));
  if (!sent) {
    void wrFocusFirstInvalid(this.demo().nativeElement, { injector: this.injector, reveal: true });
  }
}`;

  protected readonly snippet = `import { Component, ElementRef, Injector, inject, signal, viewChild } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';

import { wrFocusFirstInvalid } from 'ngwr/utils';

@Component({
  template: \`
    <form #formEl novalidate (submit)="$event.preventDefault(); save()">
      <wr-form-field label="Name">
        <input wrInput [formField]="profile.name" />
      </wr-form-field>
      <button wr-btn type="submit">Save</button>
    </form>
  \`,
})
export class Profile {
  private readonly injector = inject(Injector);
  private readonly formEl = viewChild.required<ElementRef<HTMLElement>>('formEl');

  private readonly model = signal({ name: '' });
  protected readonly profile = form(this.model, path => {
    required(path.name, { message: 'Enter a name.' });
  });

  protected async save(): Promise<void> {
    const sent = await submit(this.profile, async () => this.api.save(this.model()));
    if (!sent) void wrFocusFirstInvalid(this.formEl().nativeElement, { injector: this.injector });
  }
}`;

  protected readonly api: readonly DocApiRow[] = [
    {
      name: 'wrFocusFirstInvalid(root, options?)',
      description:
        'Focuses the first invalid control inside `root` and scrolls its field into view. Resolves to whether there was one.',
      type: '(root: HTMLElement, options?: WrFocusFirstInvalidOptions) => Promise<boolean>',
      default: '-',
    },
    {
      name: 'options.injector',
      description: 'Waits for the next render before looking. Pass it when the call follows the submit.',
      type: 'Injector',
      default: '-',
    },
    {
      name: 'options.reveal',
      description:
        'Open the closed section, kept tab or step around an invalid field first. Needs `injector`. A container of your own listens for the `wr-reveal` DOM event, opens and calls `preventDefault()`.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'options.scroll',
      description:
        'Options for `scrollIntoView`, or `false` to leave the scroll to the browser. Reduced motion always jumps.',
      type: 'ScrollIntoViewOptions | false',
      default: "{ block: 'center', behavior: 'smooth' }",
    },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Forms', url: ['/guides', 'forms'] },
    { kind: 'Directive', title: 'wrAutofocus', url: ['/reference/directives', 'autofocus'] },
  ];
}
