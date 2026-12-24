import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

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

const NAME = 'danneburn';

@Component({
  selector: 'ngwr-gs-themes-danneburn-page',
  templateUrl: './danneburn.html',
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
  ],
})
export default class ThemesDanneburnGuidePageComponent {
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

  /** From a Tuesday to the Friday of the next week, so the outline breaks once. */
  protected readonly range = signal<WrCalendarRange>([new Date(2026, 11, 15), new Date(2026, 11, 25)]);

  protected readonly months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  protected readonly years: readonly WrLineSeries[] = [
    { label: '2026', data: [820, 910, 880, 1040, 1010, 1248] },
    { label: '2025', data: [700, 720, 790, 810, 870, 905] },
  ];

  protected readonly cities: readonly WrDonutSegment[] = [
    { label: 'Almaty', value: 46, color: 'var(--wr-chart-3)' },
    { label: 'Astana', value: 27, color: 'var(--wr-chart-1)' },
    { label: 'Shymkent', value: 15, color: 'var(--wr-chart-2)' },
    { label: 'Karaganda', value: 12, color: 'var(--wr-chart-4)' },
  ];

  protected readonly week: readonly WrBarChartDatum[] = [
    { label: 'Mon', value: 142 },
    { label: 'Tue', value: 168 },
    { label: 'Wed', value: 155 },
    { label: 'Thu', value: 201 },
    { label: 'Fri', value: 236, color: 'var(--wr-chart-3)' },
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

    charts: `<wr-line-chart [series]="years" [xLabels]="months" smooth [showDots]="false" />
<wr-donut-chart [segments]="cities" [thickness]="16" rounded centerValue="46 %" />`,
    chartsTs: `months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

years: WrLineSeries[] = [
  { label: '2026', data: [820, 910, 880, 1040, 1010, 1248] },
  { label: '2025', data: [700, 720, 790, 810, 870, 905] },
];

cities: WrDonutSegment[] = [
  { label: 'Almaty', value: 46, color: 'var(--wr-chart-3)' },
  { label: 'Astana', value: 27, color: 'var(--wr-chart-1)' },
  { label: 'Shymkent', value: 15, color: 'var(--wr-chart-2)' },
  { label: 'Karaganda', value: 12, color: 'var(--wr-chart-4)' },
];`,

    styles: `// styles.scss
@use 'ngwr/theme' as wr;
@use 'ngwr/button';
@use 'ngwr/form';
@use 'ngwr/input';

@use 'ngwr/themes/danneburn';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="danneburn">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('danneburn');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'A silver capsule, 44px tall, with no line.' },
    { what: 'Label', how: '13px, medium, set in by the curve of the capsule.' },
    { what: 'Under the pointer', how: 'A darker silver.' },
    { what: 'Focused', how: 'The page inside a 3px ink line.' },
    { what: 'Invalid', how: 'The page inside a 3px red line, at rest too.' },
    { what: 'Disabled', how: 'No fill, a dashed 2px line.' },
    { what: 'Read-only', how: 'No fill, a 1px hair line.' },
  ];

  protected readonly changes: readonly Change[] = [
    { what: 'Colours', how: 'A white page, ink, silver and one red. The dark scheme is black with light ink.' },
    { what: 'Type', how: 'The system grotesque at 15px. Large text is light, labels are medium.' },
    { what: 'The line', how: 'One round 2px line draws buttons, frames, boxes and tabs.' },
    { what: 'Corners', how: 'A control is a capsule. A panel has a 26px radius, a window 30px.' },
    { what: 'Shadows', how: 'None. What floats is framed by the line.' },
    { what: 'The main action', how: 'Red. The primary token is ink, the red belongs to the theme.' },
    { what: 'On and chosen', how: 'Ink: a checked box, a switch, a chosen day, row or item.' },
    { what: 'The lamp', how: 'A red dot on what is on or current: a radio, a switch, a tab, a step, today.' },
    { what: 'Under the pointer', how: 'Silver. A button turns into ink, and an ink one into silver.' },
    { what: 'Fields', how: 'A silver capsule that takes a 3px line when it is worked in.' },
    { what: 'Disabled', how: 'A dashed line, at full opacity.' },
    { what: 'Focus', how: 'A 3px red outline, 3px off. A field shows its own line.' },
    { what: 'Tabs', how: 'The line under the strip goes round the open tab.' },
    { what: 'Ranges', how: 'One 3px line round the days, open where a week breaks.' },
    { what: 'Tables', how: 'Hair lines. A chosen row, or one under the pointer, lies in a silver capsule.' },
    { what: 'Alerts', how: 'A silver capsule with the sign in a ring. A fault is red all over.' },
    { what: 'Overlays', how: 'A frame in the line for a menu or a panel. A dialog is a bare sheet on black.' },
    { what: 'Charts', how: 'Thin round bars, one thick line with a lamp on its last point, a hair grid.' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
