import { Component, computed, model } from '@angular/core';

import { WrSlider, type WrSliderValue } from 'ngwr/slider';
import { WrStatistic } from 'ngwr/statistic';

import { ReliefMap } from '../map/map';
import { BANDS, LENGTH, metres, STOPS, TOP } from '../terrain';

/** The sheet of the profile, and the height its foot stands at. */
const SHEET = { width: 1296, height: 250, top: 18, foot: 400 };
const LAST = STOPS.length - 1;
/** The part of the map the lens shows. */
const LENS = { width: 360, height: 134 };

const across = (stop: number): number => (stop / LAST) * SHEET.width;
const up = (height: number): number =>
  SHEET.top + (1 - (height - SHEET.foot) / (TOP - SHEET.foot)) * (SHEET.height - SHEET.top);
const percent = (y: number): number => (y / SHEET.height) * 100;
const between = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

const line = `M${STOPS.map(({ height }, i) => `${across(i).toFixed(1)} ${up(height).toFixed(1)}`).join('L')}`;
const climb = STOPS.reduce((sum, { height }, i) => sum + Math.max(0, height - (STOPS[i - 1]?.height ?? height)), 0);
/** Five kilometres an hour, and an hour more for every 600 metres up. */
const minutes = Math.round((LENGTH / 5 + climb / 600) * 12) * 5;

/** The trail from the side. The slider leads the walker of the map along it. */
@Component({
  selector: 'ngwr-imhof-walk',
  templateUrl: './walk.html',
  styleUrl: './walk.scss',
  imports: [ReliefMap, WrSlider, WrStatistic],
})
export class Walk {
  /** The stop of the trail the walker stands at. */
  readonly step = model.required<number>();

  protected readonly sheet = SHEET;
  protected readonly last = LAST;
  protected readonly line = line;
  protected readonly fill = `${line}V${SHEET.height}H0Z`;
  protected readonly levels = [1000, 2000, 3000].map(height => ({
    y: up(height).toFixed(1),
    at: percent(up(height)),
    text: height.toLocaleString('en-US'),
  }));
  /** From the snow down, two stops to a tint, so they meet in a hard edge. */
  protected readonly bands = BANDS.slice(1)
    .map((top, i) => ({
      tint: `var(--height-${i})`,
      from: percent(up(top)),
      to: percent(up(i ? BANDS[i] : SHEET.foot)),
    }))
    .reverse();

  protected readonly facts = [
    { label: 'Length', value: `${LENGTH} km` },
    { label: 'Climb', value: metres(Math.round(climb / 10) * 10) },
    { label: 'Time', value: `${Math.floor(minutes / 60)} h ${minutes % 60} min` },
  ];

  protected readonly stop = computed(() => STOPS[this.step()]);
  protected readonly at = computed(() => ({
    across: (this.step() / LAST) * 100,
    up: 100 - percent(up(this.stop().height)),
  }));
  protected readonly lens = computed(() => {
    const { x, y } = this.stop();
    const left = between(x - LENS.width / 2, 0, 1296 - LENS.width);
    const top = between(y - LENS.height / 2, 0, 600 - LENS.height);
    return `${left} ${top} ${LENS.width} ${LENS.height}`;
  });

  protected readonly place = (step: number): string =>
    `${((step / LAST) * LENGTH).toFixed(1)} km, ${metres(STOPS[step].height)}`;

  protected go(step: WrSliderValue): void {
    this.step.set(Number(step));
  }
}
