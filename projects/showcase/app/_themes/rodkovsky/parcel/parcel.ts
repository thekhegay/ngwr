import { Component, computed, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCheckbox } from 'ngwr/checkbox';
import { WrRadio, WrRadioGroup } from 'ngwr/radio';
import { WrSlider, type WrSliderValue } from 'ngwr/slider';
import { WrToast } from 'ngwr/toast';

import { BlockText } from '../block-text/block-text';
import { blockWidth } from '../letters';

/** A parcel to send. It goes nowhere. */
@Component({
  selector: 'ngwr-rodkovsky-parcel',
  templateUrl: './parcel.html',
  styleUrl: './parcel.scss',
  imports: [BlockText, WrButton, WrCheckbox, WrRadio, WrRadioGroup, WrSlider],
})
export class Parcel {
  private readonly toast = inject(WrToast);

  protected readonly speeds = [
    { name: 'Standard', from: 6, rate: 1, days: 5 },
    { name: 'Fast', from: 11, rate: 2, days: 2 },
    { name: 'Tomorrow', from: 24, rate: 3, days: 1 },
  ];

  protected readonly route = signal(['Almaty', 'Astana']);
  protected readonly weight = signal<WrSliderValue>(12);
  protected readonly fragile = signal(true);
  protected readonly picked = signal<unknown>('Fast');

  protected readonly speed = computed(() => this.speeds.find(speed => speed.name === this.picked()) ?? this.speeds[0]);
  protected readonly total = computed(() => {
    const { from, rate } = this.speed();
    return String(from + rate * (Number(this.weight()) - 1) + (this.fragile() ? 4 : 0));
  });
  protected readonly totalWidth = computed(() => blockWidth(this.total(), 100, 19));

  protected swap(): void {
    this.route.update(([from, to]) => [to, from]);
  }

  protected send(): void {
    this.toast.success(`${this.route().join(' to ')}, $${this.total()}. This parcel stays on the poster.`);
  }
}
