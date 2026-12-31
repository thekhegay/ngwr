import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrEmpty } from 'ngwr/empty';

import type { PlantName } from '../drawing';
import { Print } from '../print/print';

interface Sheet {
  readonly plant: PlantName;
  readonly title: string;
  readonly line: string;
  readonly action: string;
}

/** Three screens with nothing on them yet, a plant over each. */
@Component({
  selector: 'ngwr-herkins-sheets',
  templateUrl: './sheets.html',
  styleUrl: './sheets.scss',
  imports: [Print, WrButton, WrEmpty],
})
export class Sheets {
  protected readonly sheets: readonly Sheet[] = [
    { plant: 'weed', title: 'No orders yet', line: 'The first one shows up here', action: 'Create an order' },
    { plant: 'fern', title: 'Nothing found', line: 'Check the word or clear the filter', action: 'Clear the filter' },
    { plant: 'feather', title: 'All read', line: 'No new messages', action: 'Open the archive' },
  ];
}
