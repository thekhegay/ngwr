import { Component, computed, input } from '@angular/core';

import { bloom, type NoteValue } from '../drawing';

/** The flower of a note, inside any drawing. Its colours come from the note, see `_notes.scss`. */
@Component({
  selector: 'g[ngwr-oxendrup-bloom]',
  templateUrl: './bloom.html',
  styleUrl: './bloom.scss',
})
export class BloomDrawing {
  readonly value = input.required<NoteValue>();
  protected readonly parts = computed(() => bloom(this.value()));
}
