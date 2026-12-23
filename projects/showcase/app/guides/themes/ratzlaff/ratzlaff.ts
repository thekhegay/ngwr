import { isPlatformBrowser } from '@angular/common';
import { Component, computed, DestroyRef, DOCUMENT, effect, inject, PLATFORM_ID, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Box, Inbox, Settings, Users } from 'lucide';
import { WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { WrCalendar, type WrCalendarRange } from 'ngwr/calendar';
import { WrBarChart, type WrBarChartDatum } from 'ngwr/charts/bar-chart';
import { WrDonutChart, type WrDonutSegment } from 'ngwr/charts/donut-chart';
import { WrLineChart, type WrLineSeries } from 'ngwr/charts/line-chart';
import { WrForm, WrFormError, WrFormField, WrFormSpan } from 'ngwr/form';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';
import { WrInput } from 'ngwr/input';
import { WrKnob } from 'ngwr/knob';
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
  { title: 'Orders', icon: 'inbox', count: 128, url: ['/guides/themes', 'ratzlaff'] },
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

const NAME = 'ratzlaff';
const GLOSS = '--wr-ratzlaff-gloss';

@Component({
  selector: 'ngwr-gs-themes-ratzlaff-page',
  templateUrl: './ratzlaff.html',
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
    WrCalendar,
    WrDonutChart,
    WrForm,
    WrFormError,
    WrFormField,
    WrFormSpan,
    WrInput,
    WrKnob,
    WrLineChart,
    WrSidebar,
    WrSwitch,
    WrTag,
  ],
})
export default class ThemesRatzlaffGuidePageComponent {
  private readonly theme = inject(WrTheme);

  /** Whether the site is wearing the theme right now. */
  protected readonly applied = computed(() => this.theme.name() === NAME);

  protected apply(on: boolean): void {
    this.theme.setName(on ? NAME : null);
  }

  /** The gloss in percent. The theme reads it as a number from 0 to 1. */
  protected readonly gloss = signal(100);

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

    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const root = inject(DOCUMENT).documentElement;
    effect(() => root.style.setProperty(GLOSS, String(this.gloss() / 100)));
    inject(DestroyRef).onDestroy(() => root.style.removeProperty(GLOSS));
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

    range: `<wr-calendar mode="range" [(range)]="range" />`,
    rangeTs: `range = signal<WrCalendarRange>([new Date(2026, 11, 15), new Date(2026, 11, 25)]);`,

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
    barsTs: `week: WrBarChartDatum[] = [
  { label: 'Mon', value: 142 },
  { label: 'Tue', value: 168 },
  { label: 'Wed', value: 155 },
  { label: 'Thu', value: 201 },
  { label: 'Fri', value: 236 },
  { label: 'Sat', value: 198 },
  { label: 'Sun', value: 148 },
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

@use 'ngwr/themes/ratzlaff';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="ratzlaff">`,

    gloss: `:root[data-wr-theme='ratzlaff'] {
  --wr-ratzlaff-gloss: 0.4;
}`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('ratzlaff');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'A white well sunk into the page, with a 3px corner. 34px tall.' },
    { what: 'Label', how: 'Semibold, above the field. The hint stands at the far end of the same line.' },
    { what: 'Focused', how: 'A glow in the colour of focus round the field.' },
    { what: 'Invalid', how: 'A red line, with the error in red at the far end of the label.' },
    { what: 'Disabled', how: 'A sunk fill in a hair with no depth, and muted text.' },
    { what: 'Read-only', how: 'No fill and no depth, in a hair.' },
  ];

  protected readonly roles: readonly Change[] = [
    { what: 'Blue', how: 'Primary: the main action, and what is on.' },
    { what: 'Red', how: 'Danger: a fault or a loss.' },
    { what: 'Yellow', how: 'Warning: something waits or runs out.' },
    { what: 'Green', how: 'Success: done, paid, growth.' },
    { what: 'Teal', how: 'Info: a note, something new.' },
    { what: 'Deep blue', how: 'A material, never an action: the pointer in a menu and a chosen row, with white text.' },
  ];

  protected readonly changes: readonly Change[] = [
    { what: 'Colours', how: 'An even grey page, white cards and five role colours. The dark scheme is graphite.' },
    { what: 'Type', how: 'Lucida Grande where the system has it. Buttons and headings are regular, labels semibold.' },
    {
      what: 'Gel',
      how: 'What has a colour: a light along the top, a break at the middle, a glow from below and a dark rim.',
    },
    { what: 'Plastic', how: 'What is plain: white with the same break. Buttons, the tab strip, the head of a table.' },
    { what: 'The gloss', how: 'One number from 0 to 1, read by every light. At 0 the gel is a flat colour.' },
    { what: 'Controls', how: 'Capsules for an action and a choice, a 3px corner for a field. 27, 34 and 44px tall.' },
    { what: 'A label on gel', how: 'Dark in both schemes: white does not hold on the light along the top.' },
    {
      what: 'Under the pointer',
      how: 'Gel and plastic lighten a step. Under a press they darken and lose their shadow.',
    },
    { what: 'A quiet button', how: 'Underlined text with no plate.' },
    { what: 'Disabled', how: 'A sunk fill in a hair with muted text, at full opacity and with no light.' },
    { what: 'Focus', how: 'A 3px outline, 2px off. A button glows under it, and a field glows round its line.' },
    { what: 'Tabs', how: 'One capsule of plastic with a line between the tabs. The open one is gel.' },
    { what: 'Dates', how: 'A sunk sheet. A chosen day is a ball of gel, today is semibold in blue.' },
    {
      what: 'Tables',
      how: 'A head of plastic, no lines between rows, every other row pale blue, the chosen one white on blue.',
    },
    { what: 'Tags', how: 'A capsule of gel in the colour of the role. A plain one is plastic.' },
    { what: 'Alerts', how: 'The tint of the kind under a light, in a line of the kind, with the sign in a ball.' },
    { what: 'Toasts and tooltips', how: 'A pale yellow note with dark text, in both schemes.' },
    { what: 'Menus', how: 'A sheet ruled in fine stripes. The row under the pointer is white on blue.' },
    { what: 'Windows', how: 'A dialog and a window are ruled in stripes and cast one deep shadow.' },
    {
      what: 'Charts',
      how: 'Seven colours. Bars lit from one side like tubes, a 4px line, a ring that casts a shadow.',
    },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
