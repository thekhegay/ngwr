import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Copy } from 'lucide';
import { WrButton } from 'ngwr/button';
import { WrCopyToClipboard } from 'ngwr/directives';
import { WrFormField } from 'ngwr/form';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';
import { WrInput, WrInputGroup, WrInputPrefix, WrInputSuffix, WrPasswordToggle } from 'ngwr/input';
import { NgxMaskDirective, provideNgxMask } from 'ngx-mask';

import InputPreview from './input.preview';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocInstallComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-input-page',
  templateUrl: './input.html',
  // Component-level, so ngx-mask stays out of the root providers and the main bundle.
  providers: [provideNgxMask(), provideWrIcons(wrLucideIcons({ copy: Copy }))],
  imports: [
    InputPreview,
    DocOverviewComponent,
    FormsModule,
    NgxMaskDirective,
    WrButton,
    WrCopyToClipboard,
    WrFormField,
    WrInput,
    WrInputGroup,
    WrInputPrefix,
    WrInputSuffix,
    WrPasswordToggle,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocInstallComponent,
    DocApiComponent,
  ],
})
export default class InputComponent {
  protected readonly text = signal('Hello world');
  protected readonly typed = signal('');
  protected readonly amount = signal(0);
  protected readonly password = signal('');
  protected readonly invite = 'https://example.com/invite/7Q2K';
  protected readonly query = signal('ngwr');
  protected readonly phone = signal('');
  protected readonly card = signal('');
  protected readonly expiry = signal('');
  protected readonly cvc = signal('');
  protected readonly date = signal('');
  protected readonly money = signal('');
  protected readonly country = signal('');

  protected readonly snippets = {
    basic: `<input wrInput placeholder="Type here…" [(ngModel)]="text" />`,

    valueInput: `<input wrInput placeholder="Type here…" (valueInput)="query.set($event)" />`,

    select: `<wr-form-field label="Country" hint="We ship to these.">
  <select wrInput [formControl]="country">
    <option value="">Choose a country</option>
    <option value="kz">Kazakhstan</option>
    <option value="gb">United Kingdom of Great Britain and Northern Ireland</option>
  </select>
</wr-form-field>`,

    types: `<input wrInput type="email" placeholder="you@example.com" />
<input wrInput type="number" placeholder="0" />
<input wrInput type="search" placeholder="Search" />`,

    affixes: `<wr-input-group>
  <span wrInputPrefix>$</span>
  <input wrInput type="number" [(ngModel)]="amount" />
  <span wrInputSuffix>USD</span>
</wr-input-group>`,

    borderWidth: `<input wrInput value="1px border" aria-label="1px border" />
<input
  wrInput
  value="2px border"
  aria-label="2px border"
  style="--wr-input-border: var(--wr-color-danger); --wr-input-border-width: 2px"
/>`,

    borderWidthInvalid: `.wr-form-field--invalid .wr-input {
  --wr-input-border-width: 2px;
}`,

    rounded: `<input wrInput rounded placeholder="Rounded" />`,

    password: `<wr-input-group>
  <input wrInput type="password" [(ngModel)]="password" #pwInput />
  <wr-password-toggle [for]="pwInput" />
</wr-input-group>`,

    clearable: `<wr-input-group clearable>
  <input wrInput aria-label="Search" placeholder="Search" [(ngModel)]="query" />
</wr-input-group>
<wr-input-group [loading]="pending()">
  <input wrInput aria-label="Username" [(ngModel)]="username" />
</wr-input-group>`,

    maskSetup: `import { provideEnvironmentNgxMask } from 'ngx-mask';

bootstrapApplication(AppComponent, {
  providers: [provideEnvironmentNgxMask({ thousandSeparator: ',', decimalMarker: '.' })],
});

// In a component:
import { NgxMaskDirective } from 'ngx-mask';

@Component({
  imports: [NgxMaskDirective, WrInput, FormsModule],
})
export class MyForm {}`,

    maskUsage: `<!-- Phone (US-style) -->
<input wrInput mask="(000) 000-0000" placeholder="(555) 555-5555" [(ngModel)]="phone" />

<!-- Credit card -->
<input wrInput mask="0000 0000 0000 0000" placeholder="4242 4242 4242 4242" [(ngModel)]="card" />

<!-- Expiry MM/YY -->
<input wrInput mask="00/00" placeholder="12/29" [(ngModel)]="expiry" />

<!-- CVC (3 digits) -->
<input wrInput mask="000" placeholder="123" [(ngModel)]="cvc" />

<!-- Date DD/MM/YYYY -->
<input wrInput mask="00/00/0000" placeholder="31/12/2026" [(ngModel)]="date" />

<!-- Money: separator with two-decimal precision -->
<wr-input-group>
  <span wrInputPrefix>$</span>
  <input wrInput mask="separator.2" [(ngModel)]="money" placeholder="1,234.56" />
</wr-input-group>`,

    button: `<wr-input-group>
  <input wrInput readonly aria-label="Invite link" [value]="invite" />
  <button
    wr-btn
    ghost
    size="sm"
    type="button"
    icon="copy"
    aria-label="Copy the link"
    wrInputSuffix
    style="align-self: center; width: 1.5rem; height: 1.5rem; padding: 0; margin-inline-end: var(--wr-space-xs)"
    [wrCopyToClipboard]="invite"
  ></button>
</wr-input-group>`,

    disabled: `<input wrInput placeholder="Disabled" disabled />`,
  };

  protected readonly directiveApi: readonly DocApiRow[] = [
    {
      name: 'wrInput',
      description: 'Styles a native `<input>`, `<textarea>` or `<select>`.',
      type: 'attribute',
      default: '—',
    },
    { name: 'size', description: 'Control size.', type: `'sm' | 'md' | 'lg'`, default: `'md'` },
    { name: 'rounded', description: 'Pill-shaped corners.', type: 'boolean', default: 'false' },
    {
      name: '(valueInput)',
      description: 'The field text on every `input` event, typed as a string.',
      type: 'string',
      default: '—',
    },
  ];

  protected readonly groupApi: readonly DocApiRow[] = [
    {
      name: 'wr-input-group',
      description: 'Wraps the input with its affixes or toggle.',
      type: 'component',
      default: '—',
    },
    { name: 'rounded', description: 'Pill-shaped corners.', type: 'boolean', default: 'false' },
    {
      name: 'clearable',
      description:
        'Shows a clear (×) button while the field has text and is neither disabled nor read-only. Clearing fires an `input` event on the field and puts focus back in it.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'clearLabel',
      description: 'Accessible name of the clear button. Defaults to the `common.clear` catalog key.',
      type: 'string | null',
      default: 'null',
    },
    {
      name: 'loading',
      description: 'Shows a spinner after the field and marks the field `aria-busy`. The field stays editable.',
      type: 'boolean',
      default: 'false',
    },
    { name: '(cleared)', description: 'Emitted after the clear button emptied the field.', type: 'void', default: '—' },
  ];

  protected readonly affixApi: readonly DocApiRow[] = [
    {
      name: '[wrInputPrefix]',
      description: 'The affix before the input: left in LTR, right in RTL.',
      type: 'attribute',
      default: '—',
    },
    {
      name: '[wrInputSuffix]',
      description: 'The affix after the input: right in LTR, left in RTL.',
      type: 'attribute',
      default: '—',
    },
  ];

  protected readonly passwordToggleApi: readonly DocApiRow[] = [
    { name: 'for', description: 'The linked password `<input>` reference.', type: 'HTMLInputElement', required: true },
    {
      name: 'showPasswordLabel',
      description: 'Accessible name while the password is hidden. Defaults to the `input.showPassword` catalog key.',
      type: 'string | null',
      default: 'null',
    },
    {
      name: 'hidePasswordLabel',
      description: 'Accessible name while the password is shown. Defaults to the `input.hidePassword` catalog key.',
      type: 'string | null',
      default: 'null',
    },
  ];
}
