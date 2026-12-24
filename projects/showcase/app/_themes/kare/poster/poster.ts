import { CdkDrag } from '@angular/cdk/drag-drop';
import { afterNextRender, Component, DestroyRef, inject, model, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { WrButton } from 'ngwr/button';
import { WrDropdown, WrDropdownItem, WrDropdownMenu } from 'ngwr/dropdown';

import { Magnifier } from '../magnifier/magnifier';
import { patternImage, PATTERNS } from '../pixels';
import { Window } from '../window/window';
import { Word } from '../word/word';

import { ROUTES, wrPath } from '#routes';

const CLOCK = new Intl.DateTimeFormat('en', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

/** The poster of the `kare` page: a desk under a pattern, with a menu and two windows. */
@Component({
  selector: 'ngwr-kare-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [CdkDrag, Magnifier, RouterLink, Window, Word, WrButton, WrDropdown, WrDropdownItem, WrDropdownMenu],
})
export class Poster {
  /** The number of the pattern the desk is covered with. */
  readonly pattern = model(0);

  protected readonly guide = wrPath(ROUTES.guides, ROUTES.guides.themes, ROUTES.guides.themes.kare);
  protected readonly patterns = PATTERNS.map(({ name, rows }) => ({ name, image: patternImage(rows) }));

  protected readonly dyes = [
    { name: 'Ink', use: 'The main action, the chosen one', tint: 'var(--wr-color-on-surface)' },
    { name: 'Blue', use: 'Help, something new', tint: 'var(--wr-color-info)' },
    { name: 'Green', use: 'Done, growing', tint: 'var(--wr-color-success)' },
    { name: 'Ochre', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Red', use: 'An error, a removal', tint: 'var(--wr-color-danger)' },
    { name: 'Paper', use: 'The page', tint: 'var(--wr-color-surface)' },
    { name: 'Pattern', use: 'Where a grey would be', tint: 'var(--wr-kare-dots)' },
  ];

  /** The window that was moved last lies over the other. */
  protected readonly front = signal<'theme' | 'glass'>('theme');
  protected readonly now = signal('');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const tick = (): void => this.now.set(CLOCK.format(new Date()).replace(',', ''));
      tick();
      const timer = setInterval(tick, 10_000);
      destroyRef.onDestroy(() => clearInterval(timer));
    });
  }
}
