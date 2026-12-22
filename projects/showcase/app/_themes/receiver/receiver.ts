import { Component, computed, signal } from '@angular/core';

import { Pause, Play, SkipBack, SkipForward } from 'lucide';
import { WrButton } from 'ngwr/button';
import { WrCard } from 'ngwr/card';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';
import { WrKnob } from 'ngwr/knob';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { WrSlider, type WrSliderValue } from 'ngwr/slider';
import { WrSwitch } from 'ngwr/switch';

type BandName = 'fm' | 'am' | 'lw' | 'sw';

interface Band {
  readonly unit: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly digits: number;
  readonly marks: readonly number[];
  readonly stations: readonly number[];
}

const BANDS: Readonly<Record<BandName, Band>> = {
  fm: {
    unit: 'MHz',
    min: 88,
    max: 108,
    step: 0.1,
    digits: 1,
    marks: [88, 92, 96, 100, 104, 108],
    stations: [91.2, 96.8, 101.7, 105.4],
  },
  am: {
    unit: 'kHz',
    min: 500,
    max: 1700,
    step: 10,
    digits: 0,
    marks: [500, 800, 1100, 1400, 1700],
    stations: [630, 890, 1140, 1530],
  },
  lw: {
    unit: 'kHz',
    min: 150,
    max: 290,
    step: 1,
    digits: 0,
    marks: [150, 185, 220, 255, 290],
    stations: [162, 198, 225, 279],
  },
  sw: {
    unit: 'MHz',
    min: 6,
    max: 18,
    step: 0.05,
    digits: 2,
    marks: [6, 9, 12, 15, 18],
    stations: [6.15, 9.6, 11.85, 15.3],
  },
};

/** A radio made of catalog components, so a theme shows on controls that belong together. It plays nothing. */
@Component({
  selector: 'ngwr-receiver',
  templateUrl: './receiver.html',
  styleUrl: './receiver.scss',
  imports: [WrButton, WrCard, WrKnob, WrSegmented, WrSlider, WrSwitch],
  providers: [
    provideWrIcons(wrLucideIcons({ play: Play, pause: Pause, 'skip-back': SkipBack, 'skip-forward': SkipForward })),
  ],
})
export class Receiver {
  protected readonly bands: readonly WrSegmentedOption<BandName>[] = [
    { value: 'fm', label: 'FM' },
    { value: 'am', label: 'AM' },
    { value: 'lw', label: 'LW' },
    { value: 'sw', label: 'SW' },
  ];

  protected readonly band = signal<BandName>('fm');
  protected readonly frequency = signal(101.7);
  protected readonly volume = signal<WrSliderValue>(6);
  protected readonly power = signal(true);
  protected readonly playing = signal(true);

  protected readonly current = computed(() => BANDS[this.band()]);
  protected readonly reading = computed(() => this.frequency().toFixed(this.current().digits));

  /** Where `value` stands on the scale of the current band, in percent. */
  protected place(value: number): number {
    const { min, max } = this.current();
    return ((value - min) / (max - min)) * 100;
  }

  protected tune(band: BandName | null): void {
    if (!band) return;
    this.band.set(band);
    this.frequency.set(BANDS[band].stations[2]);
  }

  /** The nearest station in that direction, round to the other end past the last one. */
  protected step(direction: 1 | -1): void {
    const { stations } = this.current();
    const at = this.frequency();
    const next = direction === 1 ? stations.find(s => s > at) : stations.findLast(s => s < at);
    this.frequency.set(next ?? (direction === 1 ? stations[0] : stations[stations.length - 1]));
  }
}
