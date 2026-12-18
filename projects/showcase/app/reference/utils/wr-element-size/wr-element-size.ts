import { Component } from '@angular/core';

import { SizeBox } from './size-box';

import {
  DocApiComponent,
  type DocApiRow,
  DocPageComponent,
  DocSectionComponent,
  DocSeeAlsoComponent,
  type DocSeeAlsoLink,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-utl-wr-element-size-page',
  templateUrl: './wr-element-size.html',
  imports: [SizeBox, DocPageComponent, DocSectionComponent, DocSnippetComponent, DocApiComponent, DocSeeAlsoComponent],
})
export default class WrElementSizePage {
  protected readonly snippet = `import { Component, ElementRef, computed, inject } from '@angular/core';
import { wrElementSize } from 'ngwr/utils';

@Component({
  selector: 'app-size-box',
  template: \`{{ label() }}\`,
  host: { style: 'display: block; resize: horizontal; overflow: auto' },
})
export class SizeBox {
  private readonly size = wrElementSize(inject(ElementRef)); // Signal<{ width, height }>

  protected readonly label = computed(() => \`\${Math.round(this.size().width)} × \${Math.round(this.size().height)}\`);
  protected readonly compact = computed(() => this.size().width < 480);
}`;

  protected readonly api: readonly DocApiRow[] = [
    {
      name: 'wrElementSize(element)',
      description:
        'The content box of an element as a signal that follows it. `0 × 0` until first measured and on the server. Needs an injection context; the observer disconnects with it.',
      type: '(element: ElementRef<Element> | Element) => Signal<WrElementSize>',
      default: '-',
    },
    {
      name: 'WrElementSize',
      description: 'Content box in CSS pixels, not rounded.',
      type: '{ readonly width: number; readonly height: number }',
      default: '-',
    },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    {
      kind: 'Service',
      title: 'WrPlatform',
      url: ['/reference/services', 'platform'],
      description: '`media(query)` is the same idea for the viewport.',
    },
  ];
}
