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
import StatisticPreview from '../../../reference/components/display/statistic/statistic.preview';
import AlertPreview from '../../../reference/components/feedback/alert/alert.preview';
import ProgressPreview from '../../../reference/components/feedback/progress/progress.preview';
import CheckboxPreview from '../../../reference/components/form/checkbox/checkbox.preview';
import InputOtpPreview from '../../../reference/components/form/input-otp/input-otp.preview';
import KnobPreview from '../../../reference/components/form/knob/knob.preview';
import RadioPreview from '../../../reference/components/form/radio/radio.preview';
import SegmentedPreview from '../../../reference/components/form/segmented/segmented.preview';
import SliderPreview from '../../../reference/components/form/slider/slider.preview';
import SwitchPreview from '../../../reference/components/form/switch/switch.preview';
import CardPreview from '../../../reference/components/layout/card/card.preview';
import BreadcrumbsPreview from '../../../reference/components/navigation/breadcrumbs/breadcrumbs.preview';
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

const NAME = 'wisskho';

@Component({
  selector: 'ngwr-gs-themes-wisskho-page',
  templateUrl: './wisskho.html',
  imports: [
    AlertPreview,
    BreadcrumbsPreview,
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
    InputOtpPreview,
    KnobPreview,
    PaginationPreview,
    ProgressPreview,
    RadioPreview,
    ReactiveFormsModule,
    RouterLink,
    SegmentedPreview,
    SliderPreview,
    StatisticPreview,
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
export default class ThemesWisskhoGuidePageComponent {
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
    { label: 'Fri', value: 236, color: 'var(--wr-color-primary)' },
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
  { label: 'Fri', value: 236, color: 'var(--wr-color-primary)' },
  { label: 'Sat', value: 198 },
  { label: 'Sun', value: 148 },
];`,

    styles: `// styles.scss
@use 'ngwr/theme' as wr;
@use 'ngwr/button';
@use 'ngwr/form';
@use 'ngwr/input';

@use 'ngwr/themes/wisskho';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="wisskho">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('wisskho');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'The colour of a card in a 2px line, with a 2px corner. 44px tall.' },
    { what: 'Under the pointer', how: 'The line grows to 3px in the colour of the text. The text does not move.' },
    { what: 'Focused', how: 'A 3px line in the colour of focus over the border, with 1px of the line left inside.' },
    { what: 'Invalid', how: 'A 3px line in the colour of danger, at rest too, and the error under the field.' },
    { what: 'Invalid and focused', how: 'The line of danger stays, with the line of focus round it.' },
    { what: 'Disabled', how: 'A sunk tint in a hairline, with muted text.' },
    { what: 'Read-only', how: 'No fill, in a hairline, with full text.' },
    {
      what: 'A cell of a code',
      how: 'A flap once it holds a figure. An empty one, and the one being typed in, is a field.',
    },
  ];

  protected readonly roles: readonly Change[] = [
    { what: 'Yellow', how: 'Primary: the main action, what is chosen, what is open. Its label is black.' },
    { what: 'Red', how: 'Danger: a fault or a loss.' },
    { what: 'Orange', how: 'Warning: something waits or runs out. Its label is dark.' },
    { what: 'Green', how: 'Success: done, paid, help.' },
    { what: 'Blue', how: 'Info: a note, something new. It is the colour of focus too.' },
    { what: 'Black', how: 'Text, lines, and the word of the main colour in the light scheme.' },
    { what: 'Pale grey', how: 'The page, with white cards.' },
    {
      what: 'Dark flap',
      how: 'A total, a toast, a tooltip, a strip of tabs and the head of a dialog. Dark in both schemes.',
    },
  ];

  protected readonly changes: readonly Change[] = [
    {
      what: 'Colours',
      how: 'A pale grey page, white cards, black text and five role colours. The dark scheme keeps the same yellow.',
    },
    { what: 'Type', how: 'Helvetica Neue, then Helvetica, Segoe UI and Arial. Labels, buttons and titles are bold.' },
    { what: 'Corners', how: 'Square, or 2px. A flap has 3px.' },
    { what: 'Shadows', how: 'None. What floats stands in a 2px line.' },
    {
      what: 'Yellow',
      how: 'Every yellow plate has a 2px black line in the light scheme. Yellow is never the colour of a word there.',
    },
    {
      what: 'Flap',
      how: 'A dark plate with light text: the value of a statistic, a filled cell of a code, a toast and a tooltip.',
    },
    {
      what: 'Arrow',
      how: 'It stands in the current step and between breadcrumbs, and turns under right-to-left text.',
    },
    { what: 'Buttons', how: 'A 2px line, 42px tall, with a bold word. A quiet one has no line and is underlined.' },
    { what: 'Groups', how: 'Neighbours share one line.' },
    { what: 'Fields', how: 'A card in a 2px line, 44px tall. The pointer makes it 3px.' },
    { what: 'Disabled', how: 'A sunk tint in a hairline with muted text, at full opacity.' },
    {
      what: 'Focus',
      how: 'A 3px ring, 2px off a control, and 3px over the border of a field. It is lighter on a flap.',
    },
    { what: 'Tabs', how: 'A dark strip with 3px round each tab. The open one is yellow with a black word.' },
    {
      what: 'Sidebar',
      how: 'Yellow in the light scheme and dark in the dark one, with rows 46px tall from edge to edge.',
    },
    { what: 'Tables', how: 'Rows on hairlines under a 3px line. A chosen row has a 5px bar at its start.' },
    { what: 'Tags', how: 'Square, in the fill of the role with a bold word.' },
    { what: 'Badges', how: 'A square count in a 2px outline of the colour it lies on.' },
    { what: 'Alerts', how: 'A card in a 2px line of the role, with a 62px plate of that colour at its start.' },
    { what: 'Menus', how: 'Rows from edge to edge. The one under the pointer is yellow, and a removal is red.' },
    {
      what: 'Charts',
      how: 'Straight bars on a 3px axis, 2px between the parts of a stack, a 4px line with no fill under it.',
    },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
