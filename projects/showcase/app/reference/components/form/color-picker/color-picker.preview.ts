import { Component, signal } from '@angular/core';

import { WrColorPicker } from 'ngwr/color-picker';

@Component({
  selector: 'ngwr-color-picker-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrColorPicker],
  template: `<wr-color-picker [(value)]="color" />`,
})
export default class ColorPickerPreview {
  protected readonly color = signal('#3969e2');
}
