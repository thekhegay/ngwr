import { Component, ViewEncapsulation } from '@angular/core';

import { WrLineChart } from 'ngwr/charts/line-chart';

/** Orders of a week, twelve weeks in a row. */
const GOODS = [
  { name: 'Cup', data: [61, 66, 63, 72, 78, 74, 85, 82, 91, 97, 94, 108] },
  { name: 'Tablecloth', data: [52, 55, 50, 57, 54, 59, 56, 60, 58, 61, 63, 62] },
  { name: 'Notebooks', data: [20, 24, 22, 27, 25, 29, 28, 33, 31, 34, 33, 36] },
  { name: 'Teapot', data: [38, 36, 37, 33, 34, 31, 32, 28, 30, 27, 26, 25] },
  { name: 'Stool', data: [14, 13, 16, 15, 17, 15, 18, 16, 19, 17, 18, 18] },
  { name: 'Apron', data: [9, 11, 10, 12, 10, 13, 12, 11, 14, 12, 13, 13] },
];

const PALE = 'var(--wr-chart-grid)';

/** One chart for each of the goods, all on one scale, the rest of them pale behind it. */
@Component({
  selector: 'ngwr-tufte-multiples',
  templateUrl: './multiples.html',
  styleUrl: './multiples.scss',
  // It draws the lines of `wr-line-chart`.
  encapsulation: ViewEncapsulation.None,
  host: { class: 'ngwr-multiples' },
  imports: [WrLineChart],
})
export class Multiples {
  protected readonly charts = GOODS.map(({ name, data }) => {
    const first = data[0];
    const last = data[data.length - 1];
    const falls = last < first;
    return {
      name,
      last,
      falls,
      summary: `${name}: from ${first} to ${last} orders a week`,
      // The last one lies over the rest.
      series: [
        ...GOODS.filter(other => other.name !== name).map(other => ({
          label: other.name,
          data: other.data,
          color: PALE,
        })),
        { label: name, data, color: falls ? 'var(--wr-color-danger)' : 'var(--wr-color-on-surface)' },
      ],
    };
  });
}
