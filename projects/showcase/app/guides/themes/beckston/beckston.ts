import { Component, computed, inject, signal } from '@angular/core';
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
  { title: 'Orders', icon: 'inbox', count: 128, url: ['/guides/themes', 'beckston'] },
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

const NAME = 'beckston';

@Component({
  selector: 'ngwr-gs-themes-beckston-page',
  templateUrl: './beckston.html',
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
    WrLineChart,
    WrSidebar,
    WrSwitch,
    WrTag,
  ],
})
export default class ThemesBeckstonGuidePageComponent {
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

@use 'ngwr/themes/beckston';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="beckston">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('beckston');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'A plate in a 2px line with 4px corners. 40px tall.' },
    { what: 'Label', how: 'Semibold, above the field. The hint stands at the far end of the same line.' },
    {
      what: 'Under the pointer',
      how: 'A sunk fill. In the dark scheme, where the line is grey, the line darkens too.',
    },
    { what: 'Focused', how: 'A 3px line in the colour of focus, drawn inward.' },
    { what: 'Invalid', how: 'A red line, with the error in red at the far end of the label.' },
    { what: 'Disabled', how: 'A sunk fill in a hair, with muted text.' },
    { what: 'Read-only', how: 'No fill, in a hair.' },
  ];

  protected readonly roles: readonly Change[] = [
    { what: 'Blue', how: 'Primary: the main action, and what is on.' },
    { what: 'Red', how: 'Danger: a fault or a loss. On a tag its piece of the line is broken.' },
    { what: 'Yellow', how: 'Warning: something waits or runs out. Its label and its words are dark.' },
    { what: 'Green', how: 'Success: done, paid, growth.' },
    { what: 'Light blue', how: 'Info: a note, something new. On a tag it is a ring.' },
    { what: 'Pale blue', how: 'A material, never an action: a chosen row, the pointer in a menu, the veil.' },
  ];

  protected readonly changes: readonly Change[] = [
    { what: 'Colours', how: 'A white page, charcoal text and five role colours. The dark scheme is blue-black.' },
    { what: 'Type', how: 'Gill Sans at 17px. Labels, buttons and headings are semibold, the rest regular.' },
    { what: 'The line', how: '8px, in the first chart colour: tabs, steps, a menu, a progress bar, an axis.' },
    { what: 'The ring', how: 'A charcoal rim round the page colour. It marks the open tab, the current row and step.' },
    { what: 'Controls', how: 'A flat plate: a 2px frame and a 4px corner. 30, 40 and 48px tall.' },
    { what: 'Shadows', how: 'None, and no gradient. What floats is framed by the line.' },
    { what: 'The main action', how: 'A plane of blue that darkens under the pointer and again under a press.' },
    { what: 'A quiet button', how: 'Underlined text with no frame.' },
    { what: 'Under the pointer', how: 'A sunk grey. A menu row takes the pale blue.' },
    { what: 'Disabled', how: 'A sunk fill in a hair with muted text, at full opacity.' },
    { what: 'Focus', how: 'A 3px outline, 2px off. A field draws it inward.' },
    { what: 'Tabs', how: 'The line under the row, a tick under each tab and a ring under the open one.' },
    { what: 'Dates', how: 'A chosen day is a ring with no fill. Today has a piece of the line under it.' },
    { what: 'Tables', how: 'A quiet head over a 2px line, hairs between rows, the chosen row on pale blue.' },
    { what: 'Tags', how: 'No plate: a piece of the line in the colour of the role, then the word.' },
    { what: 'Alerts', how: 'No plate: a line in the colour of the kind, and the sign in a ring on it.' },
    { what: 'Toasts and tooltips', how: 'A charcoal plate, light in the dark scheme.' },
    { what: 'Overlays', how: 'A panel in the line. A dialog lies over a pale blue veil.' },
    { what: 'Charts', how: 'Straight bars on an axis that is the line, one thick line with a ring on its last point.' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
