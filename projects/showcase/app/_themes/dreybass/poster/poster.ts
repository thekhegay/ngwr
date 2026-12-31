import { Component, computed, DestroyRef, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';

import { PhoneBody } from '../body/body';
import { KEYS } from '../keys';
import { sound } from '../tone';

type Shell = 'ivory' | 'aqua' | 'moss' | 'red' | 'coal';

/** As many digits as the window shows. */
const LONGEST = 10;

/** The poster of the `dreybass` page: a telephone that dials, on the end of the two stripes. */
@Component({
  selector: 'ngwr-dreybass-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [PhoneBody, WrButton],
})
export class Poster {
  private audio?: AudioContext;

  protected readonly keys = KEYS;
  protected readonly digits = signal('1248');
  /** In pairs, the way a number is read out. */
  protected readonly dialled = computed(() => this.digits().replace(/(..)(?=.)/g, '$1 '));

  protected readonly shells: readonly { readonly value: Shell; readonly name: string }[] = [
    { value: 'ivory', name: 'Ivory' },
    { value: 'aqua', name: 'Aqua' },
    { value: 'moss', name: 'Moss' },
    { value: 'red', name: 'Red' },
    { value: 'coal', name: 'Black' },
  ];
  protected readonly shell = signal<Shell>('ivory');

  protected readonly dyes = [
    { name: 'Blue stripe', use: 'Wider than the ochre', tint: 'var(--wr-dreybass-blue)' },
    { name: 'Ochre stripe', use: 'Always the second', tint: 'var(--wr-dreybass-ochre)' },
    { name: 'Blue key', use: 'The main action, what is chosen', tint: 'var(--wr-color-primary)' },
    { name: 'Moss', use: 'Done, growing', tint: 'var(--wr-color-success)' },
    { name: 'Amber', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Red', use: 'An error, a loss', tint: 'var(--wr-color-danger)' },
    { name: 'Panel', use: 'Menus and tooltips', tint: 'light-dark(#2f2c29, #0f0d0b)' },
  ];

  constructor() {
    inject(DestroyRef).onDestroy(() => void this.audio?.close());
  }

  protected dial(index: number): void {
    const { sign } = KEYS[index];
    this.digits.update(digits => (digits.length < LONGEST ? digits : '') + sign);
    this.audio ??= new AudioContext();
    sound(this.audio, index);
  }
}
