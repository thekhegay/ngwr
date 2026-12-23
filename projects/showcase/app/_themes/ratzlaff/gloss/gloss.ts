import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, DOCUMENT, effect, inject, PLATFORM_ID, signal } from '@angular/core';

import { WrSlider, type WrSliderValue } from 'ngwr/slider';

const GLOSS = '--wr-ratzlaff-gloss';

/** The one number of the theme, set for the whole page while it is open, and what it is a part of. */
@Component({
  selector: 'ngwr-ratzlaff-gloss',
  templateUrl: './gloss.html',
  styleUrl: './gloss.scss',
  imports: [WrSlider],
})
export class Gloss {
  protected readonly gloss = signal<WrSliderValue>(100);
  protected readonly percent = (value: number): string => `${value}%`;

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const { style } = inject(DOCUMENT).documentElement;
    effect(() => style.setProperty(GLOSS, String(Number(this.gloss()) / 100)));
    inject(DestroyRef).onDestroy(() => style.removeProperty(GLOSS));
  }
}
