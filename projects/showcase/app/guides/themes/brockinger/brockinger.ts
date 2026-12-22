import { Component, computed, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { WrForm, WrFormError, WrFormField, WrFormSpan } from 'ngwr/form';
import { WrInput } from 'ngwr/input';
import { WrSwitch } from 'ngwr/switch';
import { WrTheme } from 'ngwr/theme';

import ButtonPreview from '../../../reference/components/buttons/button/button.preview';
import PaginationPreview from '../../../reference/components/data/pagination/pagination.preview';
import CheckboxPreview from '../../../reference/components/form/checkbox/checkbox.preview';
import RadioPreview from '../../../reference/components/form/radio/radio.preview';
import SegmentedPreview from '../../../reference/components/form/segmented/segmented.preview';
import SliderPreview from '../../../reference/components/form/slider/slider.preview';
import SwitchPreview from '../../../reference/components/form/switch/switch.preview';
import CardPreview from '../../../reference/components/layout/card/card.preview';
import DropdownPreview from '../../../reference/components/navigation/dropdown/dropdown.preview';
import TabsPreview from '../../../reference/components/navigation/tabs/tabs.preview';

import {
  DocCodeComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSeeAlsoComponent,
  type DocSeeAlsoLink,
  DocSnippetComponent,
} from '#core/components';

interface Change {
  readonly what: string;
  readonly how: string;
}

const NAME = 'brockinger';

@Component({
  selector: 'ngwr-gs-themes-brockinger-page',
  templateUrl: './brockinger.html',
  imports: [
    ButtonPreview,
    CardPreview,
    CheckboxPreview,
    DocCodeComponent,
    DocPageComponent,
    DocSectionComponent,
    DocSeeAlsoComponent,
    DocSnippetComponent,
    DropdownPreview,
    PaginationPreview,
    RadioPreview,
    ReactiveFormsModule,
    RouterLink,
    SegmentedPreview,
    SliderPreview,
    SwitchPreview,
    TabsPreview,
    WrForm,
    WrFormError,
    WrFormField,
    WrFormSpan,
    WrInput,
    WrSwitch,
  ],
})
export default class ThemesBrockingerGuidePageComponent {
  private readonly theme = inject(WrTheme);

  /** Whether the site is wearing the theme right now. */
  protected readonly applied = computed(() => this.theme.name() === NAME);

  protected apply(on: boolean): void {
    this.theme.setName(on ? NAME : null);
  }

  /** Starts empty and touched, so its error shows from the first paint. */
  protected readonly phone = new FormControl('', {
    nonNullable: true,
    // The field finds its required mark by this very function, so it is not bound.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    validators: [Validators.required],
  });

  protected readonly city = new FormControl({ value: 'Almaty', disabled: true }, { nonNullable: true });

  constructor() {
    this.phone.markAsTouched();
  }

  protected readonly snippets = {
    form: [
      {
        label: 'HTML',
        language: 'angular-html' as const,
        code: `<form wrForm columns="2">
  <wr-form-field label="Name">
    <input wrInput value="Alice Kim" />
  </wr-form-field>
  <wr-form-field label="Email" hint="For the receipt">
    <input wrInput type="email" placeholder="alice@example.com" />
  </wr-form-field>
  <wr-form-field label="Phone">
    <input wrInput type="tel" [formControl]="phone" />
    <wr-form-error key="required">Enter a number</wr-form-error>
  </wr-form-field>
  <wr-form-field label="City">
    <input wrInput [formControl]="city" />
  </wr-form-field>
  <wr-form-field label="Order number" wrFormSpan>
    <input wrInput readonly value="4812" />
  </wr-form-field>
</form>`,
      },
      {
        label: 'TS',
        language: 'angular-ts' as const,
        code: `import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { WrForm, WrFormError, WrFormField, WrFormSpan } from 'ngwr/form';
import { WrInput } from 'ngwr/input';

@Component({
  selector: 'app-order-form',
  templateUrl: './order-form.html',
  imports: [ReactiveFormsModule, WrForm, WrFormError, WrFormField, WrFormSpan, WrInput],
})
export class OrderForm {
  readonly phone = new FormControl('', { nonNullable: true, validators: Validators.required });
  readonly city = new FormControl({ value: 'Almaty', disabled: true }, { nonNullable: true });
}`,
      },
    ],

    styles: `// styles.scss
@use 'ngwr/theme' as wr;
@use 'ngwr/button';
@use 'ngwr/form';
@use 'ngwr/input';

@use 'ngwr/themes/brockinger';

// Optional: paint the page with the theme's paper.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="brockinger">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('brockinger');`,
  };

  protected readonly cell: readonly Change[] = [
    { what: 'Cell', how: '2px frame, padding 6px 10px 5px, 53px tall. A textarea of two rows makes it 77px.' },
    { what: 'Label', how: '12px bold on a 16px line.' },
    { what: 'Value', how: '17px on a 26px line.' },
    { what: 'Hint or error', how: 'At the far end of the label line. A long one wraps and the cell grows.' },
    { what: 'Focused cell', how: 'The frame is 3px thicker, inward.' },
    { what: 'Neighbours', how: 'Share one 2px rule when they stand in one form.' },
    { what: 'A control on its own', how: '40px tall with a 2px frame, 5px in focus.' },
  ];

  protected readonly changes: readonly Change[] = [
    { what: 'Colours', how: 'Paper and ink, and one red. The primary token is the ink.' },
    { what: 'Type', how: 'The system grotesque, two weights, small text one pixel up.' },
    { what: 'Corners and shadows', how: 'None. Radios, knobs, spinners, stepper circles and donuts stay round.' },
    { what: 'Buttons', how: 'A 2px frame. Ink fill under the pointer, with no easing.' },
    { what: 'The main action', how: 'Red.' },
    { what: 'A danger button', how: 'A red outline, filled red under the pointer.' },
    { what: 'Chosen', how: 'A solid ink fill: boxes, switches, segments, rows, days.' },
    { what: 'You are here', how: 'Red: today, the open tab, the current step.' },
    { what: 'Fields', how: 'A cell of a printed form. An error fills the whole cell red.' },
    { what: 'A disabled field', how: 'Grey fill and muted text.' },
    { what: 'Focus', how: 'A 3px ink outline, 3px off.' },
    { what: 'Alerts, tags, toasts, tooltips', how: 'Solid colour, no pale tint.' },
    { what: 'Overlays', how: 'A frame: 2px for a menu or a panel, 4px for a dialog, drawer, window or calendar.' },
    { what: 'Tables', how: '2px under the head, 1px between rows.' },
    { what: 'Charts', how: 'A thick line and no grid.' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
