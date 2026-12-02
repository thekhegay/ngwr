import { Component, signal } from '@angular/core';

import { WrSlider } from 'ngwr/slider';

@Component({
  selector: 'ngwr-slider-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrSlider],
  template: `<wr-slider min="0" max="100" [(value)]="volume" />`,
})
export default class SliderPreview {
  protected readonly volume = signal(35);
}
