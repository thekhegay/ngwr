import { Component, computed, signal } from '@angular/core';

import { JUNCTIONS, LINES } from '../map';

/** The poster of the `beckston` page: the catalog as a diagram of six lines. */
@Component({
  selector: 'ngwr-beckston-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
})
export class Poster {
  protected readonly lines = LINES;
  protected readonly junctions = JUNCTIONS;
  protected readonly squares = 'ABCDEFGH'.split('');
  protected readonly summary = `ngwr components as a diagram of ${LINES.length} lines: ${LINES.map(line => line.name).join(', ')}`;

  protected readonly pointed = signal<string | null>(null);
  protected readonly held = signal<string | null>(null);
  /** The line on its own, the rest pale. */
  protected readonly shown = computed(() => this.pointed() ?? this.held());

  protected hold(name: string): void {
    this.held.update(held => (held === name ? null : name));
  }
}
