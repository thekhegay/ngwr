import { Component, computed, inject, input, signal, ViewEncapsulation } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { WrAlert } from 'ngwr/alert';
import { WrAvatar } from 'ngwr/avatar';
import { WrTag } from 'ngwr/badge';
import { WrBreadcrumbs, WrBreadcrumbsItem } from 'ngwr/breadcrumbs';
import { WrButton, WrButtonGroup } from 'ngwr/button';
import { WrCalendar } from 'ngwr/calendar';
import { WrBarChart } from 'ngwr/charts/bar-chart';
import { wrChartColor } from 'ngwr/charts/core';
import { WrDonutChart } from 'ngwr/charts/donut-chart';
import { WrLineChart } from 'ngwr/charts/line-chart';
import { WrCheckbox } from 'ngwr/checkbox';
import { WrDatePicker } from 'ngwr/date-picker';
import { WrFileUpload } from 'ngwr/file-upload';
import { WrForm, WrFormError, WrFormField, WrFormSpan } from 'ngwr/form';
import type { WrIconName } from 'ngwr/icon';
import { WrInput, WrInputGroup, WrInputSuffix } from 'ngwr/input';
import { WrInputOtp } from 'ngwr/input-otp';
import { WrKbd } from 'ngwr/keyboard';
import { WrKnob } from 'ngwr/knob';
import { WrList, WrListItem } from 'ngwr/list';
import { WrPagination } from 'ngwr/pagination';
import { WrPopover } from 'ngwr/popover';
import { WrProgress } from 'ngwr/progress';
import { WrRadio, WrRadioGroup } from 'ngwr/radio';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { WrOption, WrSelect } from 'ngwr/select';
import { WrSlider, type WrSliderValue } from 'ngwr/slider';
import { WrStatistic } from 'ngwr/statistic';
import { WrStep, WrStepper } from 'ngwr/stepper';
import { WrSwitch } from 'ngwr/switch';
import { WrTable, WrTableCell, type WrTableColumns } from 'ngwr/table';
import { WrTab, WrTabs } from 'ngwr/tabs';
import { WrTextarea } from 'ngwr/textarea';
import { WrTheme, type WrColor, type WrThemeName } from 'ngwr/theme';
import { WrToast } from 'ngwr/toast';
import { WrTypography } from 'ngwr/typography';

import { Footer } from '../../_layout/footer/footer';
import DropdownPreview from '../../reference/components/navigation/dropdown/dropdown.preview';
import DialogPreview from '../../reference/components/overlays/dialog/dialog.preview';
import { ThemeSection } from '../theme-section/theme-section';

import type { ThemeNotes, ThemeSigns } from './theme-notes';

import { ROUTES, wrLink, wrPath } from '#routes';

type Layout =
  | 'poster'
  | 'banner'
  | 'panels'
  | 'manual'
  | 'label'
  | 'line'
  | 'desk'
  | 'pixel'
  | 'book'
  | 'leaf'
  | 'sheet'
  | 'plate'
  | 'note'
  | 'stripes'
  | 'signs'
  | 'group'
  | 'print';
type Period = 'day' | 'week' | 'month' | 'year';

interface Order {
  readonly number: number;
  readonly client: string;
  readonly city: string;
  readonly status: string;
  readonly amount: number;
}

const { reference, charts } = ROUTES;
const component = reference.components;

const STATUS_COLOR: Readonly<Record<string, WrColor>> = {
  Paid: 'success',
  Waiting: 'warning',
  New: 'info',
  Cancelled: 'danger',
};

/** What each layout asks of its charts. */
const CHARTS: Readonly<
  Record<
    Layout,
    {
      axis: boolean;
      bars: number;
      ring: number;
      thickness: number;
      round: boolean;
      /** Slices with straight ends, for a thick ring under a smooth line. */
      sliced?: boolean;
      pie?: boolean;
      area?: boolean;
      /** The largest share in the hole of a ring with straight slices. */
      middle?: boolean;
      /** A grid under the week, for a theme that cuts it into the bars. */
      grid?: boolean;
      /** A ring at each point of the lines. */
      dots?: boolean;
      /** The shares of the ring again, as bars that take the place of its legend. */
      strips?: boolean;
    }
  >
> = {
  poster: { axis: false, bars: 260, ring: 148, thickness: 40, round: false },
  banner: { axis: false, bars: 260, ring: 200, thickness: 43, round: false },
  panels: { axis: true, bars: 200, ring: 148, thickness: 28, round: false },
  manual: { axis: false, bars: 260, ring: 180, thickness: 14, round: true },
  label: { axis: false, bars: 270, ring: 220, thickness: 0, round: true, pie: true },
  line: { axis: false, bars: 240, ring: 200, thickness: 32, round: false },
  desk: { axis: false, bars: 240, ring: 220, thickness: 0, round: true, pie: true, area: true },
  pixel: { axis: false, bars: 240, ring: 200, thickness: 0, round: false, pie: true },
  book: { axis: false, bars: 260, ring: 130, thickness: 0, round: false, pie: true, grid: true, strips: true },
  leaf: { axis: false, bars: 260, ring: 216, thickness: 42, round: true, sliced: true, area: true },
  sheet: { axis: false, bars: 260, ring: 218, thickness: 41, round: true, sliced: true, area: true },
  plate: { axis: false, bars: 240, ring: 200, thickness: 45, round: false },
  note: { axis: false, bars: 240, ring: 218, thickness: 44, round: true, sliced: true, area: true },
  stripes: { axis: false, bars: 240, ring: 218, thickness: 44, round: false, area: true, middle: true },
  signs: { axis: false, bars: 240, ring: 218, thickness: 50, round: false, middle: true },
  group: { axis: false, bars: 240, ring: 218, thickness: 50, round: true, sliced: true },
  print: { axis: false, bars: 240, ring: 218, thickness: 47, round: false, middle: true, dots: true },
};

/**
 * The page of one theme: its poster, a scene of its own, then the catalog. The
 * layouts are the ways the themes set a page: a poster's ruled columns, a
 * banner over each section, panels on a canvas, a page of a manual, a label with
 * its name large and the words at the far side, a line of text over a body, and
 * the same line without a rule, for a desk with windows on it or for one drawn in
 * single cells, a page of a book in one weight and italic, a leaflet with a curl at the end
 * of every rule, a sheet of a map with a scale at the end of each, a grey plate
 * with a groove cut after each name, a note with a braid over each section, two
 * stripes that run from each name to the edge of the window, a sign with an
 * arrow before each name, white groups on a striped page, and a print with a
 * dimension line from each name to its words.
 */
@Component({
  selector: 'ngwr-theme-page',
  templateUrl: './theme-page.html',
  styleUrl: './theme-page.scss',
  // It lays out `ngwr-theme-section`, the projected ones included.
  encapsulation: ViewEncapsulation.None,
  host: { class: 'ngwr-theme-page', '[class]': '"ngwr-theme-page--" + layout()' },
  imports: [
    DialogPreview,
    DropdownPreview,
    Footer,
    ReactiveFormsModule,
    RouterLink,
    ThemeSection,
    WrAlert,
    WrAvatar,
    WrBarChart,
    WrBreadcrumbs,
    WrBreadcrumbsItem,
    WrButton,
    WrButtonGroup,
    WrCalendar,
    WrCheckbox,
    WrDatePicker,
    WrDonutChart,
    WrFileUpload,
    WrForm,
    WrFormError,
    WrFormField,
    WrFormSpan,
    WrInput,
    WrInputGroup,
    WrInputOtp,
    WrInputSuffix,
    WrKbd,
    WrKnob,
    WrLineChart,
    WrList,
    WrListItem,
    WrOption,
    WrPagination,
    WrPopover,
    WrProgress,
    WrRadio,
    WrRadioGroup,
    WrSegmented,
    WrSelect,
    WrSlider,
    WrStatistic,
    WrStep,
    WrStepper,
    WrSwitch,
    WrTab,
    WrTable,
    WrTableCell,
    WrTabs,
    WrTag,
    WrTextarea,
    WrTypography,
  ],
})
export class ThemePage {
  private readonly theme = inject(WrTheme);
  private readonly toast = inject(WrToast);

  readonly name = input.required<WrThemeName>();
  readonly label = input.required<string>();
  readonly layout = input<Layout>('poster');
  readonly notes = input.required<ThemeNotes>();
  /** The theme's page in the guides. */
  readonly guide = input.required<string>();
  /** Icons of the theme's own for its messages and statuses. The components draw theirs without them. */
  readonly signs = input<ThemeSigns>({});
  /** A picture for each person of the team. The initials show without them. */
  readonly faces = input<readonly string[]>([]);

  protected readonly all = wrPath(ROUTES.themes);
  protected readonly kept = computed(() => this.theme.name() === this.name());

  protected readonly parts = {
    buttons: [
      wrLink(reference, component, component.button),
      wrLink(reference, component, component.buttonGroup),
      wrLink(reference, component, component.keyboard),
    ],
    fields: [
      wrLink(reference, component, component.form),
      wrLink(reference, component, component.formField),
      wrLink(reference, component, component.select),
      wrLink(reference, component, component.datePicker),
      wrLink(reference, component, component.inputOtp),
      wrLink(reference, component, component.fileUpload),
    ],
    choices: [
      wrLink(reference, component, component.checkbox),
      wrLink(reference, component, component.radio),
      wrLink(reference, component, component.switch),
      wrLink(reference, component, component.segmented),
      wrLink(reference, component, component.slider),
      wrLink(reference, component, component.knob),
      wrLink(reference, component, component.calendar),
    ],
    charts: [
      wrLink(reference, component, component.statistic),
      wrLink(charts, charts.barChart),
      wrLink(charts, charts.lineChart),
      wrLink(charts, charts.donutChart),
    ],
    table: [
      wrLink(reference, component, component.table),
      wrLink(reference, component, component.badge),
      wrLink(reference, component, component.pagination),
    ],
    navigation: [
      wrLink(reference, component, component.tabs),
      wrLink(reference, component, component.breadcrumbs),
      wrLink(reference, component, component.stepper),
      wrLink(reference, component, component.list),
    ],
    messages: [
      wrLink(reference, component, component.alert),
      wrLink(reference, component, component.toast),
      wrLink(reference, component, component.popover),
      wrLink(reference, component, component.progress),
    ],
    windows: [wrLink(reference, component, component.dialog), wrLink(reference, component, component.dropdown)],
  };

  // Fields
  protected readonly city = signal<string | null>('almaty');
  protected readonly day = signal<Date | null>(new Date(2026, 11, 24));
  protected readonly code = signal('471');
  protected readonly file = signal<File | null>(null);
  /** Too short and touched, so its error shows from the first paint. */
  protected readonly password = new FormControl('anna', {
    nonNullable: true,
    validators: Validators.minLength(8),
  });

  // Choices
  protected readonly email = signal(true);
  protected readonly sms = signal(false);
  protected readonly every = computed(() => this.email() && this.sms());
  protected readonly some = computed(() => this.email() !== this.sms());
  protected readonly delivery = signal<unknown>('courier');
  protected readonly autosave = signal(true);
  protected readonly sound = signal(false);
  protected readonly periods: readonly WrSegmentedOption<Period>[] = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
    { value: 'year', label: 'Year' },
  ];
  protected readonly period = signal<Period | null>('week');
  protected readonly brightness = signal<WrSliderValue>(70);
  protected readonly dials = [
    { label: 'Bass', value: signal(70) },
    { label: 'Mid', value: signal(45) },
    { label: 'Treble', value: signal(88) },
  ];

  // Charts
  protected readonly charts = computed(() => CHARTS[this.layout()]);
  protected readonly week = [
    { label: 'Mon', value: 142 },
    { label: 'Tue', value: 168 },
    { label: 'Wed', value: 155 },
    { label: 'Thu', value: 190 },
    // The best day: a theme with one strong colour sets it apart in the sheet.
    { label: 'Fri', value: 246, color: `var(--ngwr-theme-best, ${wrChartColor(0)})` },
    { label: 'Sat', value: 214 },
    { label: 'Sun', value: 133 },
  ];
  protected readonly months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  protected readonly years = [
    { label: '2026', data: [2.7, 3, 2.9, 3.4, 3.6, 3.5, 4, 4.3, 4.1, 4.8, 5.1, 5.7] },
    { label: '2025', data: [2, 2.1, 2.3, 2.2, 2.5, 2.6, 2.7, 2.6, 2.9, 3.1, 3, 3.2] },
  ];
  /** A theme with one strong colour hands out its greys in the sheet. */
  protected readonly cities = [
    { label: 'Almaty', value: 46, color: `var(--ngwr-theme-slice-1, ${wrChartColor(0)})` },
    { label: 'Astana', value: 27, color: `var(--ngwr-theme-slice-2, ${wrChartColor(1)})` },
    { label: 'Shymkent', value: 15, color: `var(--ngwr-theme-slice-3, ${wrChartColor(2)})` },
    { label: 'Karaganda', value: 12, color: `var(--ngwr-theme-slice-4, ${wrChartColor(3)})` },
  ];
  /** A theme that keeps its first colour for the best day names the one under the rest. */
  protected readonly bar = `var(--ngwr-theme-bar, ${wrChartColor(0)})`;
  protected readonly percent = (value: number): string => `${value}%`;
  protected readonly thousands = (value: number): string => `${value}k`;

  // Table
  protected readonly columns: WrTableColumns<Order> = {
    number: { title: 'No.' },
    client: { title: 'Client' },
    city: { title: 'City' },
    status: { title: 'Status' },
    amount: { title: 'Amount', align: 'end', format: value => `$${Number(value).toFixed(2)}` },
  };
  protected readonly orders: readonly Order[] = [
    { number: 1042, client: 'Anna Kovaleva', city: 'Almaty', status: 'Paid', amount: 485 },
    { number: 1041, client: 'Timur Akhmetov', city: 'Astana', status: 'Waiting', amount: 129.9 },
    { number: 1040, client: 'Olga Kim', city: 'Shymkent', status: 'New', amount: 73 },
    { number: 1039, client: 'Daniyar Seitov', city: 'Karaganda', status: 'Cancelled', amount: 312.4 },
  ];
  protected readonly chosen = signal<readonly unknown[]>([1041]);
  protected readonly page = signal(2);

  // Navigation
  protected readonly tab = signal<string | null>('overview');
  protected readonly step = signal(1);
  protected readonly team = [
    { name: 'Anna Kovaleva', role: 'Design', state: 'Online', color: 'success' },
    { name: 'Timur Akhmetov', role: 'Front end', state: null, color: null },
    { name: 'Olga Kim', role: 'Product', state: 'On leave', color: null },
    { name: 'Daniyar Seitov', role: 'Testing', state: null, color: null },
  ] as const;

  constructor() {
    this.password.markAsTouched();
  }

  protected statusColor(status: unknown): WrColor {
    return STATUS_COLOR[String(status)] ?? 'info';
  }

  protected statusSign(status: unknown): WrIconName | null {
    const color = this.statusColor(status);
    return color === 'primary' ? null : (this.signs()[color === 'info' ? 'fresh' : color] ?? null);
  }

  protected checkAll(on: boolean): void {
    this.email.set(on);
    this.sms.set(on);
  }

  protected remove(): void {
    const undo = { label: 'Undo', run: (): void => void this.toast.success('The file is back') };
    this.toast.show({ message: 'File deleted', closable: true, action: undo });
  }

  protected keep(): void {
    this.theme.setName(this.kept() ? null : this.name());
  }
}
