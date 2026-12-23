import { Component, computed, signal } from '@angular/core';

import { Cat } from '../cat/cat';

/** The poster of the `tanakoike` page: the name printed on a box, and a cat that hides in it. */
@Component({
  selector: 'ngwr-tanakoike-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [Cat],
})
export class Poster {
  protected readonly hidden = signal(false);
  protected readonly line = computed(() => (this.hidden() ? 'No cat here.' : 'Keep the box.'));

  protected readonly dyes = [
    { key: 'burgundy', name: 'Burgundy', says: 'The main action, the choice, a link' },
    { key: 'indigo', name: 'Indigo', says: 'A note, something new' },
    { key: 'tea', name: 'Tea leaf', says: 'Done, paid, growing' },
    { key: 'turmeric', name: 'Turmeric', says: 'Waiting, running out' },
    { key: 'vermilion', name: 'Vermilion', says: 'A fault, a loss, delete' },
    { key: 'charcoal', name: 'Charcoal', says: 'Text and lines' },
    { key: 'cardboard', name: 'Cardboard', says: 'Menus, labels, the selected row' },
  ];
}
