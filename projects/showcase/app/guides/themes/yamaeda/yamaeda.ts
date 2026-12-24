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

const NAME = 'yamaeda';

@Component({
  selector: 'ngwr-gs-themes-yamaeda-page',
  templateUrl: './yamaeda.html',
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
export default class ThemesYamaedaGuidePageComponent {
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

  /** Mint bars, and the best day in the first colour of the palette. */
  protected readonly week: readonly WrBarChartDatum[] = [
    { label: 'Mon', value: 142, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
    { label: 'Tue', value: 168, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
    { label: 'Wed', value: 155, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
    { label: 'Thu', value: 201, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
    { label: 'Fri', value: 236 },
    { label: 'Sat', value: 198, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
    { label: 'Sun', value: 148, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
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

    charts: `<wr-line-chart [series]="years" [xLabels]="months" smooth showArea [showDots]="false" />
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
    barsTs: `// The plain bar is a colour of the theme, so the bars name it.
week: WrBarChartDatum[] = [
  { label: 'Mon', value: 142, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
  { label: 'Tue', value: 168, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
  { label: 'Wed', value: 155, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
  { label: 'Thu', value: 201, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
  { label: 'Fri', value: 236 },
  { label: 'Sat', value: 198, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
  { label: 'Sun', value: 148, color: 'var(--wr-yamaeda-bar, var(--wr-chart-1))' },
];`,

    styles: `// styles.scss
@use 'ngwr/theme' as wr;
@use 'ngwr/button';
@use 'ngwr/form';
@use 'ngwr/input';

@use 'ngwr/themes/yamaeda';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="yamaeda">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('yamaeda');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'Paper in a 1px rose-brown line, cut as a leaf. 42px tall.' },
    { what: 'Under the pointer', how: 'The line takes the colour of the text.' },
    { what: 'Focused', how: 'A blue line, 2px.' },
    { what: 'Invalid', how: 'A 2px line in the ink of danger, at rest too, and the error under the field.' },
    { what: 'Disabled', how: 'A sunk fill in a hairline.' },
    { what: 'Read-only', how: 'No fill, in a hairline.' },
  ];

  protected readonly roles: readonly Change[] = [
    { what: 'Raspberry', how: 'Primary: the main action, and what is chosen or on.' },
    { what: 'Orange-red', how: 'Danger: a fault or a loss. A button and a field carry a second line.' },
    { what: 'Ochre', how: 'Warning: something waits or runs out. Its label is dark.' },
    { what: 'Deep green', how: 'Success: done, paid, growth.' },
    { what: 'Blue', how: 'Info: a note, something new. The focus ring too.' },
    { what: 'Mint', how: 'A material, never an action: the sidebar and the ground under a window.' },
  ];

  protected readonly changes: readonly Change[] = [
    { what: 'Colours', how: 'A warm page, wine-dark text and five role colours. The dark scheme is a warm night.' },
    {
      what: 'Type',
      how: 'A humanist sans for text and an old-style serif for headings, tabs and numbers. One weight.',
    },
    {
      what: 'Corners',
      how: 'A leaf: two round and two sharp, from a checkbox to a dialog. It does not turn over in RTL.',
    },
    { what: 'Shadows', how: 'None, and no gradient. What floats is framed by the line.' },
    { what: 'The main action', how: 'A plane of raspberry that deepens under the pointer and under a press.' },
    { what: 'Danger', how: 'Orange-red with a second line inside, so it is told from raspberry without its colour.' },
    { what: 'On and chosen', how: 'A plane of raspberry: a box, a radio, a segment, the current row of a sidebar.' },
    {
      what: 'Under the pointer',
      how: 'A raspberry tint on a button and a menu row, a sunk fill on a table row. A pressed button sinks too.',
    },
    { what: 'Fields', how: 'Paper in the line. The line doubles and turns blue in focus.' },
    { what: 'Disabled', how: 'A sunk fill in a hairline, at full opacity.' },
    { what: 'Focus', how: 'A 2px blue outline, 3px off. A field shows its own line.' },
    { what: 'Tabs', how: 'Serif words on a line, with 3px of raspberry under the open one.' },
    {
      what: 'Dates',
      how: 'The chosen day is a flower of seven circles. Today is underlined, a closed day struck through.',
    },
    { what: 'Tables', how: 'No frame, a quiet head over a raspberry line, hairs between rows.' },
    { what: 'Alerts', how: 'The tint of the role with no line, the sign in its ink and a serif title.' },
    { what: 'Toasts and tooltips', how: 'A plate of the night, light in the dark scheme.' },
    { what: 'Overlays', how: 'A paper panel in the line. A dialog has a double raspberry line on a mint ground.' },
    { what: 'Charts', how: 'Seven colours, bars with a round top, a smooth line over a tenth of its colour.' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
