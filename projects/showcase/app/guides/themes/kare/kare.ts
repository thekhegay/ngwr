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
  { title: 'Orders', icon: 'inbox', count: 128, url: ['/guides/themes', 'kare'] },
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

const NAME = 'kare';

/** The pattern where the theme is on, the first chart colour where it is not. */
const DOTS = 'var(--wr-kare-dots, var(--wr-chart-1))';

@Component({
  selector: 'ngwr-gs-themes-kare-page',
  templateUrl: './kare.html',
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
export default class ThemesKareGuidePageComponent {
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
    { label: 'Mon', value: 142, color: DOTS },
    { label: 'Tue', value: 168, color: DOTS },
    { label: 'Wed', value: 155, color: DOTS },
    { label: 'Thu', value: 201, color: DOTS },
    { label: 'Fri', value: 236 },
    { label: 'Sat', value: 198, color: DOTS },
    { label: 'Sun', value: 148, color: DOTS },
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
    barsTs: `// The pattern of the theme: a private value, so name a fallback beside it.
const DOTS = 'var(--wr-kare-dots, var(--wr-chart-1))';

week: WrBarChartDatum[] = [
  { label: 'Mon', value: 142, color: DOTS },
  { label: 'Tue', value: 168, color: DOTS },
  { label: 'Wed', value: 155, color: DOTS },
  { label: 'Thu', value: 201, color: DOTS },
  { label: 'Fri', value: 236 },
  { label: 'Sat', value: 198, color: DOTS },
  { label: 'Sun', value: 148, color: DOTS },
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

@use 'ngwr/themes/kare';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="kare">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('kare');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'The page in a 1px line of ink, with a square corner. 34px tall.' },
    { what: 'Label', how: 'Bold, above the field.' },
    { what: 'Focused', how: 'A 2px ring in the colour of focus, a pixel off the line.' },
    { what: 'Invalid', how: 'A red line twice as thick, with the error in red under the field.' },
    { what: 'Disabled', how: 'A line of dots and muted text, at full opacity.' },
    { what: 'Read-only', how: 'A line of dots under the value, and no box.' },
  ];

  protected readonly roles: readonly Change[] = [
    { what: 'Ink', how: 'Primary: the main action, and what is chosen. Black in the light scheme, white in the dark.' },
    { what: 'Red', how: 'Danger: a fault or a loss.' },
    { what: 'Amber', how: 'Warning: something waits or runs out.' },
    { what: 'Green', how: 'Success: done, paid, growth.' },
    { what: 'Blue', how: 'Info: a note, something new. The focus ring too.' },
  ];

  protected readonly changes: readonly Change[] = [
    { what: 'Colours', how: 'A white page and black ink, and the reverse in the dark scheme. Four role colours.' },
    { what: 'No grey', how: 'Where a tone would stand there is a 4px pattern of dots, the page or one sunk step.' },
    { what: 'Type', how: 'Geneva where the system has it. Two weights: regular, and bold for a label and a heading.' },
    { what: 'Lines', how: 'Every line is 1px and every corner square, save a button, a tab and a tooltip at 7px.' },
    {
      what: 'The negative',
      how: 'What is chosen or pressed is ink with the page colour on it. A tag, a box and an icon on it turn too.',
    },
    {
      what: 'The hard shadow',
      how: '2px to the right and down, with no blur: under the pointer, and under what floats.',
    },
    { what: 'Controls', how: '26, 32 and 42px tall for a button, 34px for a field.' },
    { what: 'A quiet button', how: 'Underlined text with no line round it.' },
    { what: 'Disabled', how: 'A line of dots and muted text, at full opacity.' },
    { what: 'Focus', how: 'A 2px ring in blue, a pixel off the element.' },
    { what: 'Choices', how: 'A cross in a box, a dot in a ring, a square switch that fills with ink.' },
    {
      what: 'Tabs',
      how: 'A plate for each tab with round shoulders. The open one stands 5px taller with no line under it.',
    },
    { what: 'Dates', how: 'A chosen day is its negative, today is underlined, a closed day is struck through.' },
    {
      what: 'Tables',
      how: 'A line of ink under the head and lines of dots between rows. The chosen row is its negative.',
    },
    { what: 'Tags', how: 'Bold words in the ink of the role, in a line of the same colour.' },
    { what: 'Alerts', how: 'A line and a hard shadow, with the sign on a plate in the colour of the kind.' },
    { what: 'Toasts and tooltips', how: 'A toast is a negative. A tooltip is the page in a line with a 7px corner.' },
    { what: 'Menus', how: 'A line and a hard shadow. The row under the pointer is its negative.' },
    { what: 'Windows', how: 'A dialog has two lines round it and a hard shadow, over a veil of sparse dots.' },
    {
      what: 'Charts',
      how: 'Seven colours. Every bar and key stands in a line of ink, and each later series has a pattern of its own.',
    },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
