import { Component, ViewEncapsulation } from '@angular/core';

import { WrSparkline } from 'ngwr/charts/sparkline';

/** Shares of the cities in percent, a year apart. */
const SHARES = [
  { city: 'Almaty', from: 40, to: 46 },
  { city: 'Astana', from: 28, to: 27 },
  { city: 'Karaganda', from: 19, to: 12 },
  { city: 'Shymkent', from: 13, to: 15 },
];

const y = (share: number): number => 26 + (46 - share) * 5.6;

/** A page of a report: charts as long as a word, notes in the margin, and a slope for what changed. */
@Component({
  selector: 'ngwr-tufte-report',
  templateUrl: './report.html',
  styleUrl: './report.scss',
  // It reddens the last point of `wr-sparkline`.
  encapsulation: ViewEncapsulation.None,
  host: { class: 'ngwr-report' },
  imports: [WrSparkline],
})
export class Report {
  /** Hundreds of orders a month, January to December. */
  protected readonly website = [4, 6, 6, 9, 11, 11, 14, 16, 15, 20, 21, 24];
  protected readonly store = [22, 20, 21, 20, 21, 18, 19, 17, 16, 18, 16, 15];
  /** Orders brought in an hour. */
  protected readonly couriers = [18, 19, 17, 21, 22, 20, 24, 23, 26, 28, 27, 31];

  protected readonly slopes = SHARES.map(({ city, from, to }) => ({
    city,
    from,
    to,
    left: y(from),
    right: y(to),
    falls: from - to > 5,
  }));
  protected readonly summary = `Shares of the cities, 2025 and 2026. ${SHARES.map(
    ({ city, from, to }) => `${city}: from ${from} to ${to} percent`
  ).join('. ')}.`;
}
