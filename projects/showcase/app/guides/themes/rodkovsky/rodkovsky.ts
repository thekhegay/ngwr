import { Component, computed, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { WrForm, WrFormError, WrFormField, WrFormSpan } from 'ngwr/form';
import { WrInput } from 'ngwr/input';
import { WrSwitch } from 'ngwr/switch';
import { WrTheme } from 'ngwr/theme';

import ButtonPreview from '../../../reference/components/buttons/button/button.preview';
import PaginationPreview from '../../../reference/components/data/pagination/pagination.preview';
import AlertPreview from '../../../reference/components/feedback/alert/alert.preview';
import ProgressPreview from '../../../reference/components/feedback/progress/progress.preview';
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

const NAME = 'rodkovsky';

@Component({
  selector: 'ngwr-gs-themes-rodkovsky-page',
  templateUrl: './rodkovsky.html',
  imports: [
    AlertPreview,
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
    ProgressPreview,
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
export default class ThemesRodkovskyGuidePageComponent {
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

@use 'ngwr/themes/rodkovsky';

// Optional: paint the page with the theme's paper.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="rodkovsky">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('rodkovsky');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'Frame', how: '3px of ink, on the control itself.' },
    { what: 'Label', how: 'A sign on the frame: 16px capitals, light on ink.' },
    { what: 'Hint or error', how: 'At the far end of the label line. A long one wraps under the sign.' },
    { what: 'Under the pointer', how: 'The field takes the ochre tint.' },
    { what: 'Focused', how: 'Frame and sign turn blue, and a second line appears inside the frame.' },
    { what: 'Invalid', how: 'Frame and sign turn red, and a red plate with an exclamation mark closes the field.' },
    { what: 'Disabled', how: 'A hatched fill and a pale frame.' },
    { what: 'Read-only', how: 'A 3px line under the value, and no frame.' },
  ];

  protected readonly changes: readonly Change[] = [
    { what: 'Colours', how: 'Warm paper and ink, one red, one blue and an ochre. The dark scheme is a night blue.' },
    { what: 'Type', how: 'Condensed capitals from the system for labels, buttons and numbers.' },
    { what: 'Corners and shadows', how: 'None. Radios, knobs, avatars, stepper circles, today and donuts stay round.' },
    { what: 'Frames', how: 'A double line: 3px of ink, a 3px gap and a 1px line.' },
    { what: 'Buttons', how: 'A double frame. A negative under the pointer and ochre when pressed.' },
    { what: 'The main action', how: 'Red, with a cream line inside.' },
    { what: 'On', how: 'Blue: a checked box, a switch, a slider, the focus. The primary token is this blue.' },
    { what: 'Chosen', how: 'A solid ink plate: the open tab, a menu item, a day, a page, a row.' },
    { what: 'Under the pointer', how: 'The ochre tint.' },
    { what: 'Fields', how: 'A 3px frame with the label set on it as a sign.' },
    { what: 'Disabled', how: 'Hatched, at full opacity.' },
    { what: 'Focus', how: 'A 3px blue outline, 3px off.' },
    { what: 'Alerts', how: 'A 3px frame with the icon on a plate of the alert colour.' },
    { what: 'Overlays', how: 'A 3px frame for a menu or a panel, a triple frame for a dialog.' },
    { what: 'Progress', how: 'Diagonal stripes inside a frame.' },
    { what: 'Charts', how: 'Bars are built of bricks. The first line is 9px with sharp corners. No grid.' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
