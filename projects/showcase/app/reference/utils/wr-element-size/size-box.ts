import { Component, ElementRef, computed, inject } from '@angular/core';

import { wrElementSize } from 'ngwr/utils';

/** The demo of the page: a box that prints its own content box. Drag its corner to resize it. */
@Component({
  selector: 'ngwr-size-box',
  template: `{{ label() }}`,
  host: {
    class: 'ngwr-demo-frame ngwr-demo-frame--outlined',
    style:
      'display: block; overflow: auto; resize: horizontal; width: 20rem; max-width: 100%; padding: 1rem; font-variant-numeric: tabular-nums',
  },
})
export class SizeBox {
  private readonly size = wrElementSize(inject(ElementRef));

  protected readonly label = computed(() => `${Math.round(this.size().width)} × ${Math.round(this.size().height)}`);
}
