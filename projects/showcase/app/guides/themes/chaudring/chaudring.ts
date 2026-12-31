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

const NAME = 'chaudring';

@Component({
  selector: 'ngwr-gs-themes-chaudring-page',
  templateUrl: './chaudring.html',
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
export default class ThemesChaudringGuidePageComponent {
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

@use 'ngwr/themes/chaudring';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="chaudring">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('chaudring');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'The colour of a card in a 1px line, with a shadow inside its top edge. 44px tall.' },
    { what: 'Under the pointer', how: 'The line turns to the colour of the text.' },
    { what: 'Focused', how: 'The line takes the colour of focus, with a 2px ring of it outside.' },
    { what: 'Invalid', how: 'A 2px line in the colour of danger, at rest too, and the error under the field.' },
    { what: 'Invalid and focused', how: 'The line of danger stays, with a 3px ring of focus round it.' },
    { what: 'Disabled', how: 'A flat grey fill in the line, with muted text.' },
    { what: 'Read-only', how: 'No fill and no shadow, in the line, with full text.' },
    { what: 'A cell of a code', how: 'Sunk as a field, 44px square, with a bold figure.' },
  ];

  protected readonly roles: readonly Change[] = [
    { what: 'Blue', how: 'Primary: the main action, what is chosen, what is on. It is the colour of focus too.' },
    { what: 'Red', how: 'Danger: a fault or a loss, and a count.' },
    { what: 'Orange', how: 'Warning: something waits or runs out. Its label is dark.' },
    { what: 'Green', how: 'Success: done, paid.' },
    { what: 'Purple', how: 'Info: a note, something new.' },
    { what: 'Slate', how: 'The head of a table, a breadcrumb, today in a calendar and the open tab.' },
    { what: 'Blue grey', how: 'The page, with white cards. A layout has thin stripes over it.' },
    {
      what: 'Dark',
      how: 'A toast, a tooltip, the head of a dialog and the bar at the bottom of a screen. Dark in both schemes.',
    },
    { what: 'Navy', how: 'The window of a question. The same in both schemes.' },
  ];

  protected readonly changes: readonly Change[] = [
    {
      what: 'Colours',
      how: 'A blue grey page, white cards, near black text and five role colours. The dark scheme is near black.',
    },
    { what: 'Type', how: 'Helvetica Neue, then Helvetica, Segoe UI and Arial. Labels, buttons and titles are bold.' },
    { what: 'Corners', how: '9px on a control, 11px on a card and a menu, 14px on what is large.' },
    { what: 'Shadows', how: 'A light under the bottom edge of a button, and one soft shadow under what floats.' },
    {
      what: 'Gloss',
      how: 'A shine over a filled button, what is chosen and a count: light at the top and cut off in the middle.',
    },
    { what: 'Stripes', how: 'Thin upright stripes on the ground of a layout.' },
    { what: 'High contrast', how: 'No gloss and no stripes, and darker inks and lines.' },
    { what: 'Buttons', how: 'Paper in a line, 40px tall, with a bold word. A quiet one has no line and no fill.' },
    { what: 'Groups', how: 'Neighbours share one line.' },
    { what: 'Fields', how: 'A card in a 1px line, 44px tall, sunk under a shadow inside its top edge.' },
    { what: 'Disabled', how: 'A flat grey fill with muted text, at full opacity.' },
    { what: 'Focus', how: 'A 3px ring, 2px off a control. It is white on a blue row and on today.' },
    { what: 'Switch', how: '76 by 29px with a thumb of 36px. A bar says on and a ring says off.' },
    { what: 'Tabs', how: 'Pills with bold words on a grey strip. The open one is pressed in, with a white word.' },
    { what: 'Breadcrumbs', how: 'Slate plates with a point at the start, which turns under right-to-left text.' },
    { what: 'Sidebar', how: 'Bold rows 44px tall with a hairline under each. The current one is blue.' },
    { what: 'Bottom bar', how: 'Black in both schemes, with a shine over its top half. The current place is lit.' },
    { what: 'Lists', how: 'A card of bold rows with a hairline between.' },
    { what: 'Tables', how: 'A slate head with white words, and rows on hairlines.' },
    { what: 'Calendar', how: 'Days are plates with no gap between. A closed day is struck through.' },
    { what: 'Tags', how: 'A ball in the colour of the role and a word. An outlined or chosen one is a pill.' },
    { what: 'Badges', how: 'A round count with the gloss, in a white ring.' },
    { what: 'Alerts', how: 'A card with a ball in the colour of the role, and the sign on the ball.' },
    { what: 'Menus', how: 'Bold rows with a hairline between. The one under the pointer is blue, a removal red.' },
    { what: 'Questions', how: 'A navy window with a white rim and a shine at its top.' },
    { what: 'Charts', how: 'Bars rounded by 4px at the top with a glint along one side.' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
