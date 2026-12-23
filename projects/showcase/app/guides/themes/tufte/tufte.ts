import { Component, computed, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Box, Inbox, Settings, Users } from 'lucide';
import { WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { WrBarChart, type WrBarChartDatum } from 'ngwr/charts/bar-chart';
import { WrDonutChart, type WrDonutSegment } from 'ngwr/charts/donut-chart';
import { WrLineChart, type WrLineSeries } from 'ngwr/charts/line-chart';
import { WrForm, WrFormError, WrFormField, WrFormSpan } from 'ngwr/form';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';
import { WrInput } from 'ngwr/input';
import { WrSidebar, type WrSidebarEntry } from 'ngwr/sidebar';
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

const MENU: readonly WrSidebarEntry[] = [
  { title: 'Orders', icon: 'inbox', count: 128, url: ['/guides/themes', 'tufte'] },
  { title: 'Products', icon: 'box', url: ['/guides/themes', 'overview'] },
  { title: 'Customers', icon: 'users', url: ['/guides', 'theming'] },
  { title: 'Settings', icon: 'cog', url: ['/reference/services', 'theme'] },
];

const MENU_TS = `menu: WrSidebarEntry[] = [
  { title: 'Orders', icon: 'inbox', count: 128, url: '/orders' },
  { title: 'Products', icon: 'box', url: '/products' },
  { title: 'Customers', icon: 'users', url: '/customers' },
  { title: 'Settings', icon: 'cog', url: '/settings' },
];`;

interface Change {
  readonly what: string;
  readonly how: string;
}

const NAME = 'tufte';

/** The plain bar where the theme is on, the track of a chart where it is not. */
const PLAIN = 'var(--wr-tufte-bar, var(--wr-chart-track))';
/** The bar that matters is ink. */
const BEST = 'var(--wr-color-on-surface)';

@Component({
  selector: 'ngwr-gs-themes-tufte-page',
  templateUrl: './tufte.html',
  providers: [provideWrIcons(wrLucideIcons({ inbox: Inbox, box: Box, users: Users, cog: Settings }))],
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
    WrDonutChart,
    WrForm,
    WrFormError,
    WrFormField,
    WrFormSpan,
    WrInput,
    WrLineChart,
    WrSidebar,
    WrSwitch,
    WrTag,
  ],
})
export default class ThemesTufteGuidePageComponent {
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
    { label: 'Mon', value: 142, color: PLAIN },
    { label: 'Tue', value: 168, color: PLAIN },
    { label: 'Wed', value: 155, color: PLAIN },
    { label: 'Thu', value: 201, color: PLAIN },
    { label: 'Fri', value: 236, color: BEST },
    { label: 'Sat', value: 198, color: PLAIN },
    { label: 'Sun', value: 148, color: PLAIN },
  ];

  protected readonly menu: readonly WrSidebarEntry[] = MENU;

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
import { WrKnob } from 'ngwr/knob';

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

    charts: `<wr-line-chart [series]="years" [xLabels]="months" [showDots]="false" />
<wr-donut-chart [segments]="cities" legendPosition="end" [size]="140" />`,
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
    barsTs: `// The plain bar of the theme: a private value, so name a fallback beside it.
const PLAIN = 'var(--wr-tufte-bar, var(--wr-chart-track))';
const BEST = 'var(--wr-color-on-surface)';

week: WrBarChartDatum[] = [
  { label: 'Mon', value: 142, color: PLAIN },
  { label: 'Tue', value: 168, color: PLAIN },
  { label: 'Wed', value: 155, color: PLAIN },
  { label: 'Thu', value: 201, color: PLAIN },
  { label: 'Fri', value: 236, color: BEST },
  { label: 'Sat', value: 198, color: PLAIN },
  { label: 'Sun', value: 148, color: PLAIN },
];`,
    menu: [
      { label: 'HTML', language: 'angular-html' as const, code: `<wr-sidebar ariaLabel="Shop" [entries]="menu" />` },
      { label: 'TS', language: 'angular-ts' as const, code: MENU_TS },
    ],

    styles: `// styles.scss
@use 'ngwr/theme' as wr;
@use 'ngwr/button';
@use 'ngwr/form';
@use 'ngwr/input';

@use 'ngwr/themes/tufte';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="tufte">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('tufte');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'One sand line under the text, and no box. 40px tall.' },
    { what: 'Label', how: 'Italic and muted, above the field.' },
    { what: 'Under the pointer', how: 'The line turns to ink.' },
    { what: 'Focused', how: 'A 2px ring in blue, 3px off the field, over a line of ink.' },
    { what: 'Invalid', how: 'A red line twice as thick, with the error in red under the field.' },
    { what: 'Disabled', how: 'No line, muted text on a sunk ground, at full opacity.' },
    { what: 'Read-only', how: 'The value alone, with no line under it.' },
    { what: 'Many lines', how: 'A textarea keeps a whole frame, in a hairline.' },
  ];

  protected readonly roles: readonly Change[] = [
    { what: 'Ink', how: 'Primary: the main action. Charcoal in the light scheme, cream in the dark.' },
    { what: 'Red', how: 'Danger: a fault or a loss. The rule under the current place too.' },
    { what: 'Amber', how: 'Warning: something waits or runs out.' },
    { what: 'Green', how: 'Success: done, paid, growth.' },
    { what: 'Blue', how: 'Info: a note, something new. The focus ring too.' },
  ];

  protected readonly changes: readonly Change[] = [
    { what: 'Colours', how: 'A cream page and charcoal ink, and the reverse in the dark scheme. Four role colours.' },
    { what: 'Frames and fills', how: 'Almost none. A line is 1px: ink where it parts a section, sand elsewhere.' },
    { what: 'Type', how: 'Iowan Old Style or Palatino where the system has one, 16.5px, in one weight.' },
    { what: 'Italic', how: 'What is chosen and what heads a part: a label, a table head, the open tab, a title.' },
    { what: 'The red rule', how: 'Under the open tab, the chosen segment and the current row of a menu.' },
    { what: 'Corners and shadows', how: 'Every corner is square and nothing casts a shadow.' },
    { what: 'Controls', how: '29, 36 and 48px tall for a button, 40px for a field.' },
    { what: 'A quiet button', how: 'Italic and underlined, with no line round it.' },
    { what: 'Disabled', how: 'Italic and muted in a hairline, at full opacity.' },
    { what: 'Focus', how: 'A 2px ring in blue, 3px off the element.' },
    { what: 'Choices', how: 'A 17px box or ring in ink with no fill. A switch is a square track with a block of ink.' },
    { what: 'Tabs', how: 'Words on a sand line. The open one is italic over a 2px red rule.' },
    { what: 'Steps', how: 'Rings of 17px on a line. A step done is a disc of ink, the current one a red dot.' },
    { what: 'Dates', how: 'A line above and below. A chosen day stands in a thin ring, today is red and italic.' },
    { what: 'Tables', how: 'A line of ink above the head, under it and under the table. No line between rows.' },
    { what: 'Tags', how: 'An italic word in the ink of the role, with no fill and no line.' },
    { what: 'Alerts', how: 'No fill: a 2px line above in the colour of the kind, and an italic title.' },
    {
      what: 'Toasts and tooltips',
      how: 'A toast is the one plate of ink. A tooltip is the page in a sand line, in italic.',
    },
    { what: 'Menus and windows', how: 'The page in a 1px line of ink. The row under the pointer is sunk and italic.' },
    {
      what: 'Charts',
      how: 'Seven colours. The grid is cut into the bars at every step of the scale, and a line chart dots it.',
    },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
