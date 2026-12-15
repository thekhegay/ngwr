import { Component, signal, type WritableSignal } from '@angular/core';

import { WrBarChart, type WrBarSeries } from 'ngwr/charts/bar-chart';
import { WrBoxplotChart, type WrBoxplotGroup } from 'ngwr/charts/boxplot-chart';
import { WrBulletChart } from 'ngwr/charts/bullet-chart';
import { WrCalendarHeatmap, type WrHeatmapDatum } from 'ngwr/charts/calendar-heatmap';
import { WrCandlestickChart, type WrCandlestickDatum } from 'ngwr/charts/candlestick-chart';
import { WrDonutChart, type WrDonutSegment } from 'ngwr/charts/donut-chart';
import { WrFunnelChart, type WrFunnelStage } from 'ngwr/charts/funnel-chart';
import { WrGauge } from 'ngwr/charts/gauge';
import { WrHeatmapChart, type WrHeatmapMatrix } from 'ngwr/charts/heatmap-chart';
import { WrLineChart, type WrLineSeries } from 'ngwr/charts/line-chart';
import { WrMeterGroup, type WrMeterSegment } from 'ngwr/charts/meter-group';
import { WrRadarChart, type WrRadarSeries } from 'ngwr/charts/radar-chart';
import { WrScatterChart, type WrScatterSeries } from 'ngwr/charts/scatter-chart';
import { WrSparkline } from 'ngwr/charts/sparkline';
import { WrTreemapChart, type WrTreemapNode } from 'ngwr/charts/treemap-chart';
import { WrWaterfallChart, type WrWaterfallStep } from 'ngwr/charts/waterfall-chart';

import { seeded, series } from '../data';
import { hover, q, unhover } from '../dom';
import { type BenchFixture, fixture } from '../fixture';

const TODAY = new Date(2026, 7, 12);

function swap<T>(data: WritableSignal<T>, first: T, second: T): void {
  data.update(current => (current === first ? second : first));
}

function widen(host: HTMLElement): void {
  const box = q(host, '.bench-box');
  box.style.width = box.style.width === '600px' ? '800px' : '600px';
}

function over(host: HTMLElement, selector: string): void {
  hover(q(host, selector));
}

function off(host: HTMLElement, selector: string): void {
  unhover(q(host, selector));
}

function whole(values: readonly number[]): number[] {
  return values.map(value => Math.round(value));
}

function tenth(value: number): number {
  return Math.round(value * 10) / 10;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface BarData {
  readonly series: readonly WrBarSeries[];
  readonly categories: readonly string[];
}

function barData(seed: number): BarData {
  return {
    categories: MONTHS,
    series: [
      { label: 'Starter', data: whole(series(12, seed, 120)) },
      { label: 'Team', data: whole(series(12, seed + 1, 90)) },
      { label: 'Enterprise', data: whole(series(12, seed + 2, 60)) },
    ],
  };
}

const BAR_A = barData(1);
const BAR_B = barData(11);

@Component({
  selector: 'bench-bar-chart',
  imports: [WrBarChart],
  template: `<div class="bench-box">
    <wr-bar-chart [series]="data().series" [categories]="data().categories" [height]="360" />
  </div>`,
})
class BarChartBench {
  readonly data = signal(BAR_A);
}

function boxplotGroups(seed: number): WrBoxplotGroup[] {
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Hol'].map((label, index) => ({
    label,
    values: series(60, seed + index, 100 + index * 6),
  }));
}

const BOX_A = boxplotGroups(1);
const BOX_B = boxplotGroups(21);

@Component({
  selector: 'bench-boxplot-chart',
  imports: [WrBoxplotChart],
  template: `<div class="bench-box"><wr-boxplot-chart [groups]="data()" [height]="360" /></div>`,
})
class BoxplotChartBench {
  readonly data = signal(BOX_A);
}

@Component({
  selector: 'bench-bullet-chart',
  imports: [WrBulletChart],
  template: `<div class="bench-box">
    <wr-bullet-chart
      label="Revenue"
      subLabel="Year to date, in thousands"
      [value]="value()"
      [target]="target()"
      [ranges]="ranges"
      [max]="100"
    />
  </div>`,
})
class BulletChartBench {
  protected readonly ranges: readonly number[] = [50, 75, 100];
  readonly value = signal(72);
  readonly target = signal(85);
}

function days(seed: number): WrHeatmapDatum[] {
  const random = seeded(seed);
  return Array.from({ length: 365 }, (_, index) => ({
    date: new Date(2026, 7, 12 - index),
    value: Math.floor(random() * random() * 14),
  }));
}

const DAYS_A = days(3);
const DAYS_B = days(33);

@Component({
  selector: 'bench-calendar-heatmap',
  imports: [WrCalendarHeatmap],
  template: `<div class="bench-box"><wr-calendar-heatmap [data]="data()" [endDate]="end" /></div>`,
})
class CalendarHeatmapBench {
  protected readonly end = TODAY;
  readonly data = signal(DAYS_A);
}

function candles(seed: number): WrCandlestickDatum[] {
  const random = seeded(seed);
  const closes = series(200, seed, 100);
  return closes.map((close, index) => {
    const open = index === 0 ? 100 : closes[index - 1];
    return {
      label: `Day ${index + 1}`,
      open,
      close,
      high: tenth(Math.max(open, close) + random() * 4),
      low: tenth(Math.max(0.5, Math.min(open, close) - random() * 4)),
    };
  });
}

const CANDLES_A = candles(5);
const CANDLES_B = candles(55);

@Component({
  selector: 'bench-candlestick-chart',
  imports: [WrCandlestickChart],
  template: `<div class="bench-box"><wr-candlestick-chart [data]="data()" [height]="360" /></div>`,
})
class CandlestickChartBench {
  readonly data = signal(CANDLES_A);
}

function segments(seed: number): WrDonutSegment[] {
  const random = seeded(seed);
  return ['Direct', 'Search', 'Social', 'Email', 'Referral', 'Other'].map(label => ({
    label,
    value: 20 + Math.round(random() * 80),
  }));
}

const DONUT_A = segments(7);
const DONUT_B = segments(77);

@Component({
  selector: 'bench-donut-chart',
  imports: [WrDonutChart],
  template: `<div class="bench-box"><wr-donut-chart centerValue="Visits" [segments]="data()" [size]="240" /></div>`,
})
class DonutChartBench {
  readonly data = signal(DONUT_A);
}

function stages(seed: number): WrFunnelStage[] {
  const random = seeded(seed);
  let value = 12000;
  return ['Visited', 'Signed up', 'Activated', 'Trial', 'Paid'].map(label => {
    const stage = { label, value: Math.round(value) };
    value *= 0.45 + random() * 0.3;
    return stage;
  });
}

const FUNNEL_A = stages(9);
const FUNNEL_B = stages(99);

@Component({
  selector: 'bench-funnel-chart',
  imports: [WrFunnelChart],
  template: `<div class="bench-box"><wr-funnel-chart [stages]="data()" /></div>`,
})
class FunnelChartBench {
  readonly data = signal(FUNNEL_A);
}

@Component({
  selector: 'bench-gauge',
  imports: [WrGauge],
  template: `<wr-gauge suffix="%" [value]="value()" [size]="200" />`,
})
class GaugeBench {
  readonly value = signal(64);
}

function matrix(seed: number): WrHeatmapMatrix {
  const random = seeded(seed);
  return Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => Math.round(random() * 100)));
}

const MATRIX_A = matrix(13);
const MATRIX_B = matrix(113);
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));

@Component({
  selector: 'bench-heatmap-chart',
  imports: [WrHeatmapChart],
  template: `<div class="bench-box"><wr-heatmap-chart [data]="data()" [rows]="rows" [columns]="columns" /></div>`,
})
class HeatmapChartBench {
  protected readonly rows = WEEKDAYS;
  protected readonly columns = HOURS;
  readonly data = signal(MATRIX_A);
}

function lines(seed: number): WrLineSeries[] {
  return [
    { label: 'Requests', data: series(200, seed, 100) },
    { label: 'Errors', data: series(200, seed + 1, 40) },
    { label: 'Latency', data: series(200, seed + 2, 70) },
  ];
}

const LINES_A = lines(1);
const LINES_B = lines(41);
const DAY_LABELS = Array.from({ length: 200 }, (_, index) => `Day ${index + 1}`);

@Component({
  selector: 'bench-line-chart',
  imports: [WrLineChart],
  template: `<div class="bench-box"><wr-line-chart [series]="data()" [xLabels]="labels" [height]="360" /></div>`,
})
class LineChartBench {
  protected readonly labels = DAY_LABELS;
  readonly data = signal(LINES_A);
}

function meter(seed: number): WrMeterSegment[] {
  const random = seeded(seed);
  return ['Documents', 'Photos', 'Videos', 'Apps', 'System'].map(label => ({
    label,
    value: 40 + Math.round(random() * 160),
  }));
}

const METER_A = meter(15);
const METER_B = meter(115);

@Component({
  selector: 'bench-meter-group',
  imports: [WrMeterGroup],
  template: `<div class="bench-box"><wr-meter-group [segments]="data()" [max]="1000" /></div>`,
})
class MeterGroupBench {
  readonly data = signal(METER_A);
}

const AXES = ['Speed', 'Reliability', 'Comfort', 'Safety', 'Efficiency', 'Design', 'Range', 'Price'];

function radar(seed: number): WrRadarSeries[] {
  const random = seeded(seed);
  return ['Model A', 'Model B', 'Model C'].map(label => ({
    label,
    data: AXES.map(() => Math.round(30 + random() * 70)),
  }));
}

const RADAR_A = radar(17);
const RADAR_B = radar(117);

@Component({
  selector: 'bench-radar-chart',
  imports: [WrRadarChart],
  template: `<div class="bench-box"><wr-radar-chart [axes]="axes" [series]="data()" [size]="360" /></div>`,
})
class RadarChartBench {
  protected readonly axes = AXES;
  readonly data = signal(RADAR_A);
}

function clouds(seed: number): WrScatterSeries[] {
  const random = seeded(seed);
  return ['Control', 'Variant'].map((label, group) => ({
    label,
    data: Array.from({ length: 250 }, () => {
      const x = Math.round(random() * 1000) / 10;
      return { x, y: tenth(x * (0.5 + group * 0.3) + random() * 40) };
    }),
  }));
}

const CLOUDS_A = clouds(19);
const CLOUDS_B = clouds(119);

@Component({
  selector: 'bench-scatter-chart',
  imports: [WrScatterChart],
  template: `<div class="bench-box"><wr-scatter-chart [series]="data()" [height]="360" /></div>`,
})
class ScatterChartBench {
  readonly data = signal(CLOUDS_A);
}

const SPARK_A = series(120, 23, 100);
const SPARK_B = series(120, 123, 100);

@Component({
  selector: 'bench-sparkline',
  imports: [WrSparkline],
  template: `<wr-sparkline width="12rem" height="3rem" [data]="data()" [showArea]="true" />`,
})
class SparklineBench {
  readonly data = signal(SPARK_A);
}

function tree(seed: number): WrTreemapNode[] {
  const random = seeded(seed);
  return ['Frontend', 'Backend', 'Data', 'Mobile', 'Infra'].map(label => ({
    label,
    children: Array.from({ length: 6 }, (_, index) => ({
      label: `${label} ${index + 1}`,
      value: 5 + Math.round(random() * 95),
    })),
  }));
}

const TREE_A = tree(25);
const TREE_B = tree(125);

@Component({
  selector: 'bench-treemap-chart',
  imports: [WrTreemapChart],
  template: `<div class="bench-box"><wr-treemap-chart [data]="data()" [height]="360" /></div>`,
})
class TreemapChartBench {
  readonly data = signal(TREE_A);
}

function waterfall(seed: number): WrWaterfallStep[] {
  const random = seeded(seed);
  const changes = ['Revenue', 'Refunds', 'Hosting', 'Payroll', 'Marketing', 'Licences', 'Interest', 'Tax'].map(
    (label, index): WrWaterfallStep => ({
      label,
      value: Math.round((index === 0 ? 4000 : -150 - random() * 450) + (index === 6 ? 700 : 0)),
    })
  );
  const total = changes.reduce((sum, step) => sum + step.value, 0);
  return [...changes, { label: 'Net', value: total, total: true }];
}

const WATERFALL_A = waterfall(27);
const WATERFALL_B = waterfall(127);

@Component({
  selector: 'bench-waterfall-chart',
  imports: [WrWaterfallChart],
  template: `<div class="bench-box"><wr-waterfall-chart [steps]="data()" [height]="360" /></div>`,
})
class WaterfallChartBench {
  readonly data = signal(WATERFALL_A);
}

export const CHART_FIXTURES: readonly BenchFixture[] = [
  fixture('charts/bar-chart', BarChartBench, {
    data: chart => swap(chart.data, BAR_A, BAR_B),
    hover: (_, host) => over(host, '.wr-bar-chart__category'),
    leave: (_, host) => off(host, 'wr-bar-chart'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/boxplot-chart', BoxplotChartBench, {
    data: chart => swap(chart.data, BOX_A, BOX_B),
    hover: (_, host) => over(host, 'wr-boxplot-chart [data-wr-index]'),
    leave: (_, host) => off(host, 'wr-boxplot-chart'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/bullet-chart', BulletChartBench, {
    data: chart => {
      chart.value.update(value => (value === 72 ? 91 : 72));
      chart.target.update(target => (target === 85 ? 60 : 85));
    },
    hover: (_, host) => over(host, '.wr-bullet-chart__track'),
    leave: (_, host) => off(host, 'wr-bullet-chart'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/calendar-heatmap', CalendarHeatmapBench, {
    data: chart => swap(chart.data, DAYS_A, DAYS_B),
    hover: (_, host) => over(host, '.wr-calendar-heatmap__cell'),
    leave: (_, host) => off(host, '.wr-calendar-heatmap__cells'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/candlestick-chart', CandlestickChartBench, {
    data: chart => swap(chart.data, CANDLES_A, CANDLES_B),
    hover: (_, host) => over(host, '.wr-candlestick-chart__plot'),
    leave: (_, host) => off(host, '.wr-candlestick-chart__plot'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/donut-chart', DonutChartBench, {
    data: chart => swap(chart.data, DONUT_A, DONUT_B),
    hover: (_, host) => over(host, '.wr-donut-chart__slice'),
    leave: (_, host) => off(host, 'wr-donut-chart'),
  }),
  fixture('charts/funnel-chart', FunnelChartBench, {
    data: chart => swap(chart.data, FUNNEL_A, FUNNEL_B),
    hover: (_, host) => over(host, '.wr-funnel-chart__stage'),
    leave: (_, host) => off(host, 'wr-funnel-chart'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/gauge', GaugeBench, {
    data: chart => chart.value.update(value => (value === 64 ? 88 : 64)),
    hover: (_, host) => over(host, '.wr-gauge__surface'),
    leave: (_, host) => off(host, '.wr-gauge__surface'),
  }),
  fixture('charts/heatmap-chart', HeatmapChartBench, {
    data: chart => swap(chart.data, MATRIX_A, MATRIX_B),
    hover: (_, host) => over(host, '.wr-heatmap-chart__cell'),
    leave: (_, host) => off(host, '.wr-heatmap-chart__cells'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/line-chart', LineChartBench, {
    data: chart => swap(chart.data, LINES_A, LINES_B),
    hover: (_, host) => over(host, '.wr-line-chart__plot'),
    leave: (_, host) => off(host, '.wr-line-chart__plot'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/meter-group', MeterGroupBench, {
    data: chart => swap(chart.data, METER_A, METER_B),
    hover: (_, host) => over(host, '.wr-meter-group__slice'),
    leave: (_, host) => off(host, 'wr-meter-group'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/radar-chart', RadarChartBench, {
    data: chart => swap(chart.data, RADAR_A, RADAR_B),
    hover: (_, host) => over(host, '.wr-radar-chart__svg'),
    leave: (_, host) => off(host, '.wr-radar-chart__svg'),
  }),
  fixture('charts/scatter-chart', ScatterChartBench, {
    data: chart => swap(chart.data, CLOUDS_A, CLOUDS_B),
    hover: (_, host) => over(host, '.wr-scatter-chart__plot'),
    leave: (_, host) => off(host, '.wr-scatter-chart__plot'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/sparkline', SparklineBench, {
    data: chart => swap(chart.data, SPARK_A, SPARK_B),
    hover: (_, host) => over(host, 'wr-sparkline > svg'),
    leave: (_, host) => off(host, 'wr-sparkline > svg'),
  }),
  fixture('charts/treemap-chart', TreemapChartBench, {
    data: chart => swap(chart.data, TREE_A, TREE_B),
    hover: (_, host) => over(host, '.wr-treemap-chart__tile--leaf'),
    leave: (_, host) => off(host, 'wr-treemap-chart'),
    resize: (_, host) => widen(host),
  }),
  fixture('charts/waterfall-chart', WaterfallChartBench, {
    data: chart => swap(chart.data, WATERFALL_A, WATERFALL_B),
    hover: (_, host) => over(host, 'wr-waterfall-chart [data-wr-index]'),
    leave: (_, host) => off(host, 'wr-waterfall-chart'),
    resize: (_, host) => widen(host),
  }),
];
