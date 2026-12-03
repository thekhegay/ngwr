import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCard, WrCardFooter, WrCardHeader } from 'ngwr/card';

@Component({
  selector: 'ngwr-card-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrButton, WrCard, WrCardFooter, WrCardHeader],
  template: `
    <wr-card>
      <wr-card-header>Settings</wr-card-header>
      Manage account preferences and notification rules.
      <wr-card-footer>
        <button wr-btn type="button">Cancel</button>
        <button wr-btn type="button" color="primary">Save</button>
      </wr-card-footer>
    </wr-card>
  `,
})
export default class CardPreview {}
