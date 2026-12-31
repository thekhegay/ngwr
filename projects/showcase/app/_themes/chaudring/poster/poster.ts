import { Component } from '@angular/core';

import { Phone } from '../phone/phone';

/** The poster of the `chaudring` page: the name large on the stripes, and a phone whose screen works. */
@Component({
  selector: 'ngwr-chaudring-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [Phone],
})
export class Poster {
  protected readonly dyes = [
    { name: 'Blue key', use: 'The main action, what is chosen', tint: 'var(--wr-color-primary)' },
    { name: 'Slate bar', use: 'The title of a screen', tint: 'light-dark(#4f6685, #2d343f)' },
    { name: 'Green ball', use: 'Done, a rise', tint: 'var(--wr-color-success)' },
    { name: 'Orange ball', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Red key', use: 'An error, a removal', tint: 'var(--wr-color-danger)' },
    { name: 'Violet ball', use: 'New, a note', tint: 'var(--wr-color-info)' },
    { name: 'Row', use: 'Lists and data', tint: 'var(--wr-chaudring-card)' },
  ];
}
