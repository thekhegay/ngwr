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

const NAME = 'tanakoike';

@Component({
  selector: 'ngwr-gs-themes-tanakoike-page',
  templateUrl: './tanakoike.html',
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
export default class ThemesTanakoikeGuidePageComponent {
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

  /** Cardboard bars, and the best day in the first colour of the palette. */
  protected readonly week: readonly WrBarChartDatum[] = [
    { label: 'Mon', value: 142, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
    { label: 'Tue', value: 168, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
    { label: 'Wed', value: 155, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
    { label: 'Thu', value: 201, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
    { label: 'Fri', value: 236 },
    { label: 'Sat', value: 198, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
    { label: 'Sun', value: 148, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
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

    charts: `<wr-line-chart [series]="years" [xLabels]="months" [showDots]="false" />
<wr-donut-chart [segments]="cities" pie legendPosition="end" [size]="140" />`,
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
    barsTs: `// Cardboard is a colour of the theme, so the bars name it.
week: WrBarChartDatum[] = [
  { label: 'Mon', value: 142, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
  { label: 'Tue', value: 168, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
  { label: 'Wed', value: 155, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
  { label: 'Thu', value: 201, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
  { label: 'Fri', value: 236 },
  { label: 'Sat', value: 198, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
  { label: 'Sun', value: 148, color: 'var(--wr-tanakoike-kraft, var(--wr-chart-1))' },
];`,

    styles: `// styles.scss
@use 'ngwr/theme' as wr;
@use 'ngwr/button';
@use 'ngwr/form';
@use 'ngwr/input';

@use 'ngwr/themes/tanakoike';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="tanakoike">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('tanakoike');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'Paper in a 2px line, 3px along the bottom and the left. 48px tall.' },
    { what: 'Label', how: '15px, bold, above the field.' },
    { what: 'Under the pointer', how: 'A sunk grey fill.' },
    { what: 'Focused', how: 'A 4px burgundy line, 5px along the bottom and the left.' },
    { what: 'Invalid', how: 'A vermilion line on a vermilion tint, with the error on the line of the label.' },
    { what: 'Disabled', how: 'A sunk grey fill and no line.' },
    { what: 'Read-only', how: 'No fill and no line: the value alone.' },
  ];

  protected readonly roles: readonly Change[] = [
    { what: 'Burgundy', how: 'Primary: the main action, and what is chosen or on.' },
    { what: 'Vermilion', how: 'Danger: a fault or a loss. It always carries a sign or a word.' },
    { what: 'Turmeric', how: 'Warning: something waits or runs out. Its lines and words take a dark ink.' },
    { what: 'Tea leaf', how: 'Success: done, paid, growth.' },
    { what: 'Indigo', how: 'Info: a note, something new.' },
    { what: 'Cardboard', how: 'A material, never an action: a tag with no role, a menu, a dial.' },
  ];

  protected readonly changes: readonly Change[] = [
    { what: 'Colours', how: 'A white page, charcoal text and five role colours. The dark scheme is warm black.' },
    { what: 'Type', how: 'The system gothic, a step heavier than usual: 500 for text, 700 for labels.' },
    { what: 'The line', how: '2px, and a pixel more along the bottom and the left. It stays on the left in RTL.' },
    { what: 'Corners', how: 'Uneven, like a pebble. They change under the pointer and again under a press.' },
    { what: 'Shadows', how: 'None, and no gradient. What floats is framed by the line.' },
    { what: 'The main action', how: 'A plane of burgundy with white text and no line.' },
    { what: 'On and chosen', how: 'Circled in burgundy on its tint: a box, a radio, a day, an option.' },
    { what: 'Under the pointer', how: 'A sunk grey. A menu row takes a cardboard tint.' },
    { what: 'Fields', how: 'Paper in the line. The line thickens and turns burgundy in focus.' },
    { what: 'Disabled', how: 'A sunk grey fill with no line, at full opacity.' },
    { what: 'Focus', how: 'A 3px outline, 3px off. A field shows its own line.' },
    { what: 'Tabs', how: 'A hair under the strip and one brush stroke under the open tab.' },
    { what: 'Dates', how: 'Round days, a stroke under today, a cross over a closed day.' },
    { what: 'Tables', how: 'Hair lines. A chosen row, or one under the pointer, lies on a pebble.' },
    { what: 'Alerts', how: 'A plane of the role with the sign on it, and the words on its tint.' },
    { what: 'Toasts and tooltips', how: 'A charcoal plate, light in the dark scheme.' },
    { what: 'Overlays', how: 'A paper panel in the line. A dialog has the thickest line and the largest corners.' },
    { what: 'Charts', how: 'Eight colours, flat bars with a round top, one thick line, a pie parted by the page.' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
