import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { WrCalendar } from 'ngwr/calendar';
import { WrCard, WrCardHeader } from 'ngwr/card';
import { WrSparkline } from 'ngwr/charts/sparkline';
import { WrCheckbox } from 'ngwr/checkbox';
import { WrFormField } from 'ngwr/form';
import { WrInput } from 'ngwr/input';
import { WrInputNumber } from 'ngwr/input-number';
import { WrPagination } from 'ngwr/pagination';
import { WrRadio, WrRadioGroup } from 'ngwr/radio';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { WrOption, WrSelect } from 'ngwr/select';
import { WrSlider, type WrSliderValue } from 'ngwr/slider';
import { WrStatistic } from 'ngwr/statistic';
import { WrSwitch } from 'ngwr/switch';
import { WrTextarea } from 'ngwr/textarea';
import type { WrColor } from 'ngwr/theme';
import { WrTypography } from 'ngwr/typography';

import { Footer } from '../_layout/footer/footer';

import { Calculator } from './calculator/calculator';
import { Receiver } from './receiver/receiver';
import { ThemePicker } from './theme-picker/theme-picker';

import { DocCodeComponent } from '#core/components';
import { MetaService } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

type Period = 'week' | 'month' | 'year';

interface Sales {
  readonly total: number;
  readonly delta: number;
  readonly points: readonly number[];
}

interface Shipment {
  readonly id: string;
  readonly state: string;
  readonly color: WrColor;
}

const SALES: Readonly<Record<Period, Sales>> = {
  week: { total: 312, delta: 4.2, points: [38, 44, 41, 52, 47, 39, 51] },
  month: { total: 1248, delta: 12.4, points: [210, 236, 228, 251, 274, 262, 291, 305] },
  year: { total: 14906, delta: -2.1, points: [1310, 1284, 1190, 1225, 1262, 1301, 1248, 1176, 1204, 1239, 1252, 1215] },
};

const STATES: readonly Pick<Shipment, 'state' | 'color'>[] = [
  { state: 'Delivered', color: 'success' },
  { state: 'On its way', color: 'info' },
  { state: 'Waiting', color: 'warning' },
  { state: 'Returned', color: 'danger' },
];

const SHIPMENTS: readonly Shipment[] = Array.from({ length: 12 }, (_, i) => ({
  id: `No. ${4812 - i}`,
  ...STATES[(i * 3 + Math.floor(i / 4)) % STATES.length],
}));

/** The themes the site can wear, on controls that show what each one does. */
@Component({
  selector: 'ngwr-themes',
  templateUrl: './themes.html',
  styleUrl: './themes.scss',
  imports: [
    RouterLink,
    WrButton,
    WrCalendar,
    WrCard,
    WrCardHeader,
    WrCheckbox,
    WrFormField,
    WrInput,
    WrInputNumber,
    WrOption,
    WrPagination,
    WrRadio,
    WrRadioGroup,
    WrSegmented,
    WrSelect,
    WrSlider,
    WrSparkline,
    WrStatistic,
    WrSwitch,
    WrTag,
    WrTextarea,
    WrTypography,
    Calculator,
    DocCodeComponent,
    Footer,
    Receiver,
    ThemePicker,
  ],
})
export default class ThemesPage {
  protected readonly guide = wrPath(ROUTES.guides, ROUTES.guides.themes, ROUTES.guides.themes.overview);
  protected readonly ramsive = wrPath(ROUTES.guides, ROUTES.guides.themes, ROUTES.guides.themes.ramsive);
  protected readonly brockinger = wrPath(ROUTES.guides, ROUTES.guides.themes, ROUTES.guides.themes.brockinger);

  /** Each theme on a page that wears it. */
  protected readonly pages = [
    wrLink(ROUTES.themes, ROUTES.themes.ramsive),
    wrLink(ROUTES.themes, ROUTES.themes.brockinger),
  ];

  protected readonly delivery = signal<string | null>('courier');
  protected readonly quantity = signal<number | null>(2);
  protected readonly day = signal<Date | null>(new Date(2026, 11, 24));

  protected readonly sounds = signal(true);
  protected readonly nightMode = signal(false);
  protected readonly units = signal('metric');
  protected readonly brightness = signal<WrSliderValue>(70);
  protected readonly reports = signal(true);
  protected readonly updates = signal(false);

  protected readonly periods: readonly WrSegmentedOption<Period>[] = [
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
    { value: 'year', label: 'Year' },
  ];
  protected readonly period = signal<Period | null>('month');
  protected readonly sales = computed(() => SALES[this.period() ?? 'month']);

  protected readonly page = signal(1);
  protected readonly shipments = computed(() => SHIPMENTS.slice((this.page() - 1) * 4, this.page() * 4));

  protected readonly styles = `// styles.scss
@use 'ngwr/theme';
@use 'ngwr/button';

@use 'ngwr/themes/ramsive';`;

  protected readonly attribute = `<html lang="en" data-wr-theme="ramsive">`;

  protected readonly runtime = `// or switch it while the app runs
inject(WrTheme).setName('ramsive');`;

  constructor() {
    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Themes');
    meta.setDescription('Opt-in themes for ngwr. Switch the whole catalog to another look with one stylesheet.');
    meta.setKeywords(['themes', 'ramsive', 'brockinger', 'angular theme', 'data-wr-theme', 'skeuomorphic']);
  }
}
