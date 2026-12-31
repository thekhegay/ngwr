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

const NAME = 'herkins';

@Component({
  selector: 'ngwr-gs-themes-herkins-page',
  templateUrl: './herkins.html',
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
export default class ThemesHerkinsGuidePageComponent {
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

@use 'ngwr/themes/herkins';

// Optional: paint the page with the theme's page colour.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="herkins">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('herkins');`,
  };

  protected readonly field: readonly Change[] = [
    { what: 'At rest', how: 'The colour of a card in a 1px line. 44px tall.' },
    { what: 'Under the pointer', how: 'The line turns to the colour of the text.' },
    { what: 'Focused', how: 'The line stays, and a 2px amber line stands 2px outside it.' },
    { what: 'Invalid', how: 'A 2px line in the ink of danger, at rest too, and the error under the field.' },
    { what: 'Invalid and focused', how: 'The red line, a gap and the amber line of focus.' },
    { what: 'Disabled', how: 'No fill, in a dashed line, with muted text.' },
    { what: 'Read-only', how: 'No fill, in a hairline, with full text.' },
    { what: 'A cell of a code', how: '44px square, with a figure in the serif.' },
  ];

  protected readonly roles: readonly Change[] = [
    { what: 'Blue', how: 'Primary: the main action, what is chosen, what is on. White in the dark scheme.' },
    { what: 'Red', how: 'Danger: a fault or a loss, and a count.' },
    { what: 'Ochre', how: 'Warning: something waits or runs out. Its label is dark.' },
    { what: 'Green', how: 'Success: done, paid.' },
    { what: 'Lighter blue', how: 'Info: a note, something new.' },
    { what: 'Amber', how: 'The line of focus, in both schemes.' },
    { what: 'Paper', how: 'The page, with white cards. In the dark scheme the page is blue and the lines are white.' },
    {
      what: 'Night',
      how: 'A toast and a tooltip wear the other scheme: dark on the light page, light on the dark one.',
    },
    { what: 'The coat', how: 'A sidebar and the ground under a dialog. Blue in both schemes.' },
  ];

  protected readonly changes: readonly Change[] = [
    {
      what: 'Colours',
      how: 'A paper page, white cards, dark blue text and five role colours. The dark scheme is a blue ground with white lines.',
    },
    { what: 'Type', how: 'Titles and totals in STIX Two Text, then Cambria and Georgia, at 400. The rest in PT Sans.' },
    { what: 'Corners', how: '2px everywhere. A switch, a radio and a step stay round.' },
    { what: 'Shadows', how: 'None.' },
    {
      what: 'The brush',
      how: 'The fill of a coloured button, of the chosen day and of a progress: straight above and below, ragged at its sides.',
    },
    { what: 'High contrast', how: 'Darker muted text, lines and inks.' },
    { what: 'Buttons', how: 'A 1px line with no fill. A coloured one is brushed. A quiet one is an underlined word.' },
    { what: 'Groups', how: 'Neighbours share one line, and a coloured one is filled flat.' },
    { what: 'Fields', how: 'A card in a 1px line, 44px tall.' },
    { what: 'Disabled', how: 'A dashed line with no fill and muted text, at full opacity.' },
    { what: 'Focus', how: 'A 2px amber line, 3px off a control.' },
    { what: 'Choices', how: 'A box of 20px in a 1px line. What is on is filled flat with the main colour.' },
    { what: 'Switch', how: '46 by 24px in a 1px line, with a ring of 14px for a thumb.' },
    { what: 'Slider', how: 'A ruler: a 1px line with a tick at every tenth and a round thumb.' },
    { what: 'Tabs', how: 'Words in the serif over a 1px line. Under the open one a line stands between two ticks.' },
    { what: 'Breadcrumbs', how: 'Underlined links with a short line between.' },
    { what: 'Steps', how: 'Circles of 27px in a 1px line, with titles in the serif. The current one holds a ring.' },
    { what: 'Sidebar', how: 'On the coat in both schemes. The current row is light, with a dark word.' },
    { what: 'Bottom bar', how: 'A card under a line. The current place has a fill under its icon.' },
    { what: 'Lists', how: 'No card: rows of 56px with a hairline between.' },
    { what: 'Tables', how: 'No frame and no fill. A head in the serif over a line of the text colour.' },
    {
      what: 'Calendar',
      how: 'The month in the serif and rows of 48px. Today is in a line, the chosen day is brushed.',
    },
    { what: 'Tags', how: 'A bold word in the ink of its role, in a line of that ink, with no fill.' },
    { what: 'Alerts', how: 'A tint in a line, with a title in the serif and a sign in the ink of the role.' },
    { what: 'Menus', how: 'Rows of 40px in a 1px line. The row under the pointer is tinted.' },
    { what: 'Windows', how: 'A card in a 1px line, with a second line 6px outside it.' },
    { what: 'Charts', how: 'Bars with a ragged top, points drawn as rings, and totals in the serif.' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
