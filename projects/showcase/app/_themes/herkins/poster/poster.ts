import { Component, computed, signal } from '@angular/core';

import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { WrSlider, type WrSliderValue } from 'ngwr/slider';

import type { PlantName } from '../drawing';
import { Print } from '../print/print';

/** How much of the coat has turned after so many minutes: fast at first, then slower. */
const turned = (minutes: number): number => 1 - Math.exp(-minutes / 3.2);
/** By then the print is as blue as it gets. */
const DONE = 12;

/** The poster of the `herkins` page: a print that turns blue while it lies in the sun. */
@Component({
  selector: 'ngwr-herkins-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [Print, WrSegmented, WrSlider],
})
export class Poster {
  protected readonly plants: readonly WrSegmentedOption<PlantName>[] = [
    { value: 'weed', label: 'Seaweed' },
    { value: 'fern', label: 'Fern' },
    { value: 'feather', label: 'Feather' },
  ];
  protected readonly plant = signal<PlantName | null>('weed');
  protected readonly minutes = signal<WrSliderValue>(DONE);
  protected readonly sun = computed(() =>
    Math.min(100, Math.round((100 * turned(Number(this.minutes()))) / turned(DONE)))
  );

  protected readonly dyes = [
    { name: 'Print', use: 'The main action, what is chosen', tint: 'var(--wr-color-primary)' },
    { name: 'Paper', use: 'The ground', tint: 'var(--wr-herkins-page)' },
    { name: 'Washed edge', use: 'The pointer, rows', tint: 'var(--wr-herkins-sunk)' },
    { name: 'Leaf', use: 'Done, a rise', tint: 'var(--wr-color-success)' },
    { name: 'Wet solution', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Sealing wax', use: 'An error, removal', tint: 'var(--wr-color-danger)' },
    { name: 'Ink', use: 'Text and lines', tint: 'var(--wr-color-on-surface)' },
  ];
}
