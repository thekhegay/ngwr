import { Component, signal } from '@angular/core';

import { WrKnob } from 'ngwr/knob';

@Component({
  selector: 'ngwr-knob-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrKnob],
  template: `<wr-knob suffix="%" [(value)]="volume" />`,
})
export default class KnobPreview {
  protected readonly volume = signal(70);
}
