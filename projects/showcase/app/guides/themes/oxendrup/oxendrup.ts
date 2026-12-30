import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { WrCalendar, type WrCalendarRange } from 'ngwr/calendar';
import { WrBarChart, type WrBarChartDatum } from 'ngwr/charts/bar-chart';
import { WrDonutChart, type WrDonutSegment } from 'ngwr/charts/donut-chart';
import { WrLineChart, type WrLineSeries } from 'ngwr/charts/line-chart';
import { WrForm, WrFormError, WrFormField, WrFormSpan } from 'ngwr/form';
import { WrInput } from 'ngwr/input';
import { WrSwitch } from 'ngwr/switch';
import { WrTheme } from 'ngwr/theme';

import ButtonPreview from '../../../reference/components/buttons/button/button.preview';
import PaginationPreview from '../../../reference/components/data/pagination/pagination.preview';
import AlertPreview from '../../../reference/components/feedback/alert/alert.preview';
import ProgressPreview from '../../../reference/components/feedback/progress/progress.preview';
import CheckboxPreview from '../../../reference/components/form/checkbox/checkbox.preview';
import KnobPreview from '../../../reference/components/form/knob/knob.preview';
import RadioPreview from '../../../reference/components/form/radio/radio.preview';
import SegmentedPreview from '../../../reference/components/form/segmented/segmented.preview';
import SliderPreview from '../../../reference/components/form/slider/slider.preview';
import SwitchPreview from '../../../reference/components/form/switch/switch.preview';
import CardPreview from '../../../reference/components/layout/card/card.preview';
import DropdownPreview from '../../../reference/components/navigation/dropdown/dropdown.preview';
import StepperPreview from '../../../reference/components/navigation/stepper/stepper.preview';
import TabsPreview from '../../../reference/components/navigation/tabs/tabs.preview';
import DialogPreview from '../../../reference/components/overlays/dialog/dialog.preview';
import WindowPreview from '../../../reference/components/overlays/window/window.preview';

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

const NAME = 'oxendrup';

@Component({
  selector: 'ngwr-gs-themes-oxendrup-page',
  templateUrl: './oxendrup.html',
  imports: [
    AlertPreview,
    ButtonPreview,
    CardPreview,
    CheckboxPreview,
    DialogPreview,
    DocCodeComponent,
    DocPageComponent,
    DocSectionComponent,
    DocSeeAlsoComponent,
    DocSnippetComponent,
    DropdownPreview,
    KnobPreview,
    PaginationPreview,
    ProgressPreview,
    RadioPreview,
    ReactiveFormsModule,
    RouterLink,
    SegmentedPreview,
    SliderPreview,
    StepperPreview,
    SwitchPreview,
    TabsPreview,
    WindowPreview,
    WrBarChart,
    WrButton,
    WrCalendar,
    WrDonutChart,
    WrForm,
    WrFormError,
    WrFormField,
    WrFormSpan,
    WrInput,
    WrLineChart,
    WrSwitch,
    WrTag,
  ],
})
export default class ThemesOxendrupGuidePageComponent {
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

  /** From a Tuesday to the Friday of the next week, so the range breaks once. */
  protected readonly range = signal<WrCalendarRange>([new Date(2026, 11, 15), new Date(2026, 11, 25)]);

  protected readonly months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  protected readonly years: readonly WrLineSeries[] = [
    { label: '2026', data: [820, 910, 880, 1040, 1010, 1248] },
    { label: '2025', data: [700, 720, 790, 810, 870, 905] },
  ];

  protected readonly cities: readonly WrDonutSegment[] = [
    { label: 'Almaty', value: 46 },
    { label: 'Astana', value: 27 },
    { label: 'Shymkent', value: 15 },
    { label: 'Karaganda', value: 12 },
  ];

  protected readonly week: readonly WrBarChartDatum[] = [
    { label: 'Mon', value: 142 },
    { label: 'Tue', value: 168 },
    { label: 'Wed', value: 155 },
    { label: 'Thu', value: 201 },
    { label: 'Fri', value: 236 },
    { label: 'Sat', value: 198 },
    { label: 'Sun', value: 148 },
  ];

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

    range: `<wr-calendar mode="range" [(range)]="range" />`,
    rangeTs: `range = signal<WrCalendarRange>([new Date(2026, 11, 15), new Date(2026, 11, 25)]);`,

    charts: `<wr-line-chart [series]="years" [xLabels]="months" />
<wr-donut-chart [segments]="cities" legendPosition="end" [size]="160" centerValue="1 248" centerLabel="orders" />`,
    chartsTs: `months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

years: WrLineSeries[] = [
  { label: '2026', data: [820, 910, 880, 1040, 1010, 1248] },
  { label: '2025', data: [700, 720, 790, 810, 870, 905] },
];

cities: WrDonutSegment[] = [
  { label: 'Almaty', value: 46 },
  { label: 'Astana', value: 27 },
  { label: 'Shymkent', value: 15 },
  { label: 'Karaganda', value: 12 },
];`,

    bars: `<wr-bar-chart [data]="week" showValues />`,
    barsTs: `week: WrBarChartDatum[] = [
  { label: 'Mon', value: 142 },
  { label: 'Tue', value: 168 },
  { label: 'Wed', value: 155 },
  { label: 'Thu', value: 201 },
  { label: 'Fri', value: 236 },
  { label: 'Sat', value: 198 },
  { label: 'Sun', value: 148 },
];`,

    styles: `// styles.scss
@use 'ngwr/theme' as wr;
@use 'ngwr/button';
@use 'ngwr/form';
@use 'ngwr/input';

@use 'ngwr/themes/oxendrup';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="oxendrup">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('oxendrup');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'The colour of a card in a 1.5px line, with a 4px corner. 42px tall.' },
    { what: 'Under the pointer', how: 'The line turns to the colour of the text.' },
    { what: 'Focused', how: 'A 3px line in the colour of focus over the border.' },
    { what: 'Invalid', how: 'A 2px line in the colour of danger, at rest too, and the error under the field.' },
    { what: 'Invalid and focused', how: 'The 2px line of danger stays, with the line of focus round it.' },
    { what: 'Disabled', how: 'A sunk tint in a hairline, with muted text.' },
    { what: 'Read-only', how: 'No fill, in a hairline, with full text.' },
  ];

  protected readonly roles: readonly Change[] = [
    { what: 'Violet', how: 'Primary: the main action, what is chosen, the braid.' },
    { what: 'Red', how: 'Danger: a fault or a loss. Its sign is a bar.' },
    { what: 'Yellow', how: 'Warning: something waits or runs out. Its label is dark and its sign is two dots.' },
    { what: 'Green', how: 'Success: done, paid, growth. Its sign is three dots.' },
    { what: 'Blue', how: 'Info: a note, something new. Its sign is one dot, and focus is this blue.' },
    { what: 'Cream', how: 'The page, with cards a shade lighter and text in a deep violet ink.' },
  ];

  protected readonly changes: readonly Change[] = [
    {
      what: 'Colours',
      how: 'A cream page, lighter cards, deep violet text and five role colours. The dark scheme is a violet night.',
    },
    { what: 'Type', how: 'Avenir Next, then Nunito Sans, then Segoe UI. Titles are heavy and set tight.' },
    { what: 'Corners', how: 'Three to six pixels. A circle that was asked for stays a circle.' },
    { what: 'Shadows', how: 'Only what floats casts one: a menu, a dialog, a toast.' },
    {
      what: 'Engraving',
      how: 'Thin arcs over a coloured fill: a button, the chosen segment, a switch that is on, the chosen day, the current row of a sidebar. Small fills stay flat.',
    },
    { what: 'Braid', how: 'A woven line, 14px tall: between steps, in a progress bar, at the top of a dialog.' },
    { what: 'Signs', how: 'A tag and an alert tell the state without colour: three dots, two, one, or a bar.' },
    { what: 'Buttons', how: 'A fill with engraving, or a card in a line. 40px tall. A quiet one is underlined.' },
    { what: 'Fields', how: 'A card in a 1.5px line. Focus draws 3px over the border.' },
    { what: 'Disabled', how: 'A sunk tint with muted text, at full opacity and with no engraving.' },
    { what: 'Focus', how: 'A 3px ring, 2px off a control, and 3px over the border of a field.' },
    { what: 'Tabs', how: 'Words 22px apart on a line, with a 3px bar under the open one.' },
    { what: 'Breadcrumbs', how: 'Underlined links with a 6px dot between them.' },
    { what: 'Tables', how: 'Rows on hairlines with a firmer line under the head.' },
    { what: 'Progress', how: 'The braid in a framed track. A thin one is a plain meter.' },
    { what: 'Alerts', how: 'The tint of the role with a dashed strip at the start and the sign of dots.' },
    { what: 'Tooltips', how: 'The ink of the text with the colour of the page on it.' },
    { what: 'Overlays', how: 'A dialog has the braid at its top, in the colour of danger when it asks to remove.' },
    { what: 'Charts', how: 'Square bars with upright hairlines, 2px between the parts of a stack, a 3px line.' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
