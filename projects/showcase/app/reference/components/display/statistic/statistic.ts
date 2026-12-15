import { Component, DestroyRef, computed, inject, signal } from '@angular/core';

import { WrStatistic, WrStatisticCountdown, WrStatisticGroup } from 'ngwr/statistic';

import StatisticPreview from './statistic.preview';

import {
  DocApiComponent,
  type DocApiRow,
  type DocCodeFile,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-statistic-page',
  templateUrl: './statistic.html',
  imports: [
    StatisticPreview,
    DocOverviewComponent,
    WrStatistic,
    WrStatisticCountdown,
    WrStatisticGroup,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocApiComponent,
  ],
})
export default class StatisticPageComponent {
  protected readonly snippet = `<wr-statistic label="Active users" [value]="12345" />
<wr-statistic label="Revenue" [value]="9512" prefix="$" [delta]="12.4" />`;

  protected readonly groupSnippet = `<wr-statistic-group [columns]="4" min="11rem">
  <wr-statistic label="Active users" [value]="12345" />
  <wr-statistic label="Revenue" [value]="9512" prefix="$" [delta]="12.4" />
  <wr-statistic label="Churn" [value]="1.8" [precision]="1" suffix="%" [delta]="-0.4" />
  <wr-statistic label="Sessions" [value]="48210" />
</wr-statistic-group>`;

  protected readonly countUpSnippet = `<wr-statistic label="Revenue" prefix="$" [value]="revenue()" [precision]="2" [delta]="delta()" />
<wr-statistic label="Sessions" [value]="sessions()" />

protected readonly revenue = signal(9512.4);
protected readonly sessions = signal(48210);
protected readonly delta = signal(12.4);

constructor() {
  const id = setInterval(() => {
    this.revenue.set(Math.round(Math.random() * 5_000_00) / 100);
    this.sessions.set(Math.floor(Math.random() * 90_000));
    this.delta.set(Math.round((Math.random() * 40 - 20) * 10) / 10);
  }, 2000);
  inject(DestroyRef).onDestroy(() => clearInterval(id));
}`;

  // Live count-up demo — a timer mutates these so the values tween on every tick.
  protected readonly revenue = signal(9512.4);
  protected readonly sessions = signal(48210);
  protected readonly delta = signal(12.4);

  constructor() {
    const id = setInterval(() => {
      this.revenue.set(Math.round(Math.random() * 5_000_00) / 100);
      this.sessions.set(Math.floor(Math.random() * 90_000));
      // Swing positive/negative so the up/down indicator flips green/red.
      this.delta.set(Math.round((Math.random() * 40 - 20) * 10) / 10);
    }, 2000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  protected readonly disabledSnippet = `<wr-statistic label="Overdue" [value]="7" [pressed]="true" disabled>3 this week</wr-statistic>
<wr-statistic label="Unpaid" [value]="18" [pressed]="false" disabled>due this month</wr-statistic>`;

  protected readonly pressedFiles: readonly DocCodeFile[] = [
    {
      label: 'HTML',
      language: 'angular-html',
      code: `<wr-statistic-group [columns]="3" min="10rem" role="group" aria-label="Which invoices">
  <wr-statistic label="Overdue" [value]="7" [(pressed)]="overdue">3 this week</wr-statistic>
  <wr-statistic label="Unpaid" [value]="18" [(pressed)]="unpaid">due this month</wr-statistic>
  <wr-statistic label="Disputed" [value]="2" [(pressed)]="disputed">waiting for a reply</wr-statistic>
</wr-statistic-group>`,
    },
    {
      label: 'TS',
      language: 'typescript',
      code: `protected readonly overdue = signal(true);
protected readonly unpaid = signal(false);
protected readonly disputed = signal(false);`,
    },
  ];

  protected readonly viewFiles: readonly DocCodeFile[] = [
    {
      label: 'HTML',
      language: 'angular-html',
      code: `<wr-statistic-group [columns]="3" min="10rem" role="group" aria-label="Which requests">
  @for (tile of views; track tile.view) {
    <wr-statistic
      controlled
      [label]="tile.label"
      [value]="tile.count"
      [pressed]="view() === tile.view"
      (pressedRequest)="view.set(tile.view)"
    />
  }
</wr-statistic-group>`,
    },
    {
      label: 'TS',
      language: 'typescript',
      code: `protected readonly view = signal('all');
protected readonly views = [
  { view: 'all', label: 'All', count: 128 },
  { view: 'open', label: 'Open', count: 31 },
  { view: 'late', label: 'Late', count: 4 },
];`,
    },
  ];

  protected readonly view = signal('all');
  protected readonly views = [
    { view: 'all', label: 'All', count: 128 },
    { view: 'open', label: 'Open', count: 31 },
    { view: 'late', label: 'Late', count: 4 },
  ];

  protected readonly overdue = signal(true);
  protected readonly unpaid = signal(false);
  protected readonly disputed = signal(false);

  protected readonly countdownSnippet = `<wr-statistic-countdown
  label="Launch in"
  [target]="launchDate"
  format="D days HH:mm:ss"
  (countdownEnd)="onLive()"
/>

protected readonly launchDate = new Date(Date.now() + 1000 * 60 * 60 * 36);`;

  // 36 hours out so the countdown is visibly varied in the demo.
  protected readonly launchAt = signal(Date.now() + 1000 * 60 * 60 * 36);
  protected readonly launchDate = computed(() => new Date(this.launchAt()));

  // 30 seconds out so consumers see the countdown actually fire.
  protected readonly soonAt = signal(Date.now() + 30_000);
  protected readonly soonDate = computed(() => new Date(this.soonAt()));

  protected readonly fired = signal(false);

  protected readonly api: readonly DocApiRow[] = [
    { name: '<wr-statistic>', description: 'KPI card.', type: 'component', default: '—' },
    { name: 'label', description: 'Label above the value.', type: 'string', default: "''", sub: true },
    {
      name: 'value',
      description: 'Main number or string shown.',
      type: 'number | string | null',
      default: 'null',
      sub: true,
    },
    { name: 'prefix', description: 'Leading glyph or symbol.', type: 'string', default: "''", sub: true },
    { name: 'suffix', description: 'Trailing glyph or unit.', type: 'string', default: "''", sub: true },
    {
      name: 'precision',
      description: 'Fixed decimals for numeric values.',
      type: 'number',
      default: '0',
      sub: true,
    },
    {
      name: 'animate',
      description: 'Count up to a new numeric value (off for strings / reduced motion).',
      type: 'boolean',
      default: 'true',
      sub: true,
    },
    { name: 'duration', description: 'Count-up duration in ms.', type: 'number', default: '700', sub: true },
    {
      name: '[(pressed)]',
      description:
        'Toggle state. A boolean makes the card a toggle button with `aria-pressed`; `undefined` is the static card.',
      type: 'boolean | undefined',
      default: 'undefined',
      sub: true,
    },
    {
      name: 'controlled',
      description: 'Leave `pressed` to the app: a press emits `pressedRequest` and writes nothing.',
      type: 'boolean',
      default: 'false',
      sub: true,
    },
    {
      name: '(pressedRequest)',
      description: 'The state the user asked for. Emitted only while `controlled`.',
      type: 'boolean',
      default: '—',
      sub: true,
    },
    {
      name: 'disabled',
      description:
        'Turn a toggle card off: no press, no tab stop, `aria-disabled` and the dimmed look. Nothing on a static card.',
      type: 'boolean',
      default: 'false',
      sub: true,
    },
    { name: 'delta', description: 'Change vs previous period.', type: 'number | null', default: 'null', sub: true },
    {
      name: 'deltaSuffix',
      description: 'Unit appended to the delta. Falls back to the `statistic.deltaSuffix` catalog key.',
      type: 'string | null',
      default: 'null',
      sub: true,
    },
    {
      name: '<wr-statistic-group>',
      description: 'Grid that reflows to its own width.',
      type: 'component',
      default: '—',
    },
    {
      name: 'min',
      description: 'Minimum column width before the grid reflows to fewer columns.',
      type: 'string',
      default: "'12rem'",
      sub: true,
    },
    {
      name: 'columns',
      description: 'Cap on columns for a wide container (0 = uncapped).',
      type: 'number',
      default: '0',
      sub: true,
    },
    { name: '<wr-statistic-countdown>', description: 'Live countdown variant.', type: 'component', default: '—' },
    {
      name: 'target',
      description: 'Date or timestamp to count down to.',
      type: 'Date | string | number',
      required: true,
      sub: true,
    },
    { name: 'label', description: 'Label above the value.', type: 'string', default: "''", sub: true },
    {
      name: 'format',
      description: 'Format string for the remaining time.',
      type: 'string',
      default: "'HH:mm:ss'",
      sub: true,
    },
    {
      name: 'endText',
      description: 'Text shown once it reaches zero.',
      type: 'string | null',
      default: 'null',
      sub: true,
    },
    { name: 'tickMs', description: 'Tick interval in milliseconds.', type: 'number', default: '1000', sub: true },
    {
      name: '(countdownEnd)',
      description: 'Emits once per target, when it is reached or has already passed.',
      type: 'void',
      default: '—',
      sub: true,
    },
  ];

  protected onLive(): void {
    this.fired.set(true);
  }
}
