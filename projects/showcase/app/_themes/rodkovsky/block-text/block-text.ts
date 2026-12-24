import { Component, computed, input, numberAttribute } from '@angular/core';

import { blockWidth, setBlockText } from '../letters';

/** A line of block letters inside an `<svg>`. Without `width` the letters keep their own proportions. */
@Component({
  // Set inside a drawing, so the host is the `<g>` itself.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'g[ngwrBlockText]',
  templateUrl: './block-text.html',
  styleUrl: './block-text.scss',
  host: { '[attr.stroke-width]': 'stroke()' },
})
export class BlockText {
  readonly text = input.required<string>({ alias: 'ngwrBlockText' });
  readonly height = input.required({ transform: numberAttribute });
  readonly stroke = input.required({ transform: numberAttribute });
  readonly width = input<number | undefined, unknown>(undefined, { transform: numberAttribute });
  /** How much taller the first and the last letter stand. */
  readonly ends = input(0, { transform: numberAttribute });

  protected readonly letters = computed(() => {
    const [text, height, stroke] = [this.text(), this.height(), this.stroke()];
    return setBlockText(text, this.width() ?? blockWidth(text, height, stroke), height, stroke, this.ends());
  });
}
