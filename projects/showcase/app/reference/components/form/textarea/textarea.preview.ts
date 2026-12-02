import { Component, signal } from '@angular/core';

import { WrTextarea } from 'ngwr/textarea';

@Component({
  selector: 'ngwr-textarea-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrTextarea],
  template: `<wr-textarea placeholder="Notes" [(value)]="notes" />`,
})
export default class TextareaPreview {
  protected readonly notes = signal('Call the supplier back before Friday.');
}
