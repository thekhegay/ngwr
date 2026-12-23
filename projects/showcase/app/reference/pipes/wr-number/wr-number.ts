import { Component, computed, signal } from '@angular/core';

import { WrNumber } from 'ngwr/pipes';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  type DocControl,
  DocPageComponent,
  DocPlaygroundComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-pipe-wr-number-page',
  templateUrl: './wr-number.html',
  imports: [
    WrNumber,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
    DocPlaygroundComponent,
  ],
})
export default class WrNumberPipePage {
  protected readonly amount = signal(19.99);
  protected readonly style = signal<'decimal' | 'percent' | 'currency'>('currency');
  protected readonly currency = signal<'USD' | 'EUR' | 'GBP' | 'UZS'>('USD');

  protected readonly playgroundSnippet = computed(() => {
    const style = this.style();
    if (style === 'currency') return `{{ ${this.amount()} | wrNumber: 'currency' : '${this.currency()}' }}`;
    if (style === 'percent') return `{{ ${this.amount()} | wrNumber: 'percent' }}`;
    return `{{ ${this.amount()} | wrNumber }}`;
  });

  protected readonly controls: readonly DocControl[] = [
    { kind: 'slider', label: 'Value', signal: this.amount, min: 0, max: 100000, step: 0.01, precision: 2 },
    { kind: 'select', label: 'Style', signal: this.style, options: ['decimal', 'percent', 'currency'] },
    { kind: 'select', label: 'Currency', signal: this.currency, options: ['USD', 'EUR', 'GBP', 'UZS'] },
  ];

  protected readonly snippets = {
    decimal: `{{ 1234.5 | wrNumber }}  <!-- "1,234.5" -->`,
    percent: `{{ 0.875 | wrNumber: 'percent' }}  <!-- "87.5%" -->`,
    currency: `{{ 19.99 | wrNumber: 'currency' : 'USD' }}  <!-- "$19.99" -->`,
    options: `{{ 19.9 | wrNumber: { minimumFractionDigits: 2 } }}      <!-- "19.90" -->
{{ 1234567 | wrNumber: { notation: 'compact' } }}        <!-- "1.2M"  -->`,
    fn: `import { wrFormatNumber } from 'ngwr/pipes';

wrFormatNumber(1234.5, 'en-US');                   // "1,234.5"
wrFormatNumber(0.875, 'en-US', 'percent');         // "87.5%"
wrFormatNumber(19.99, 'de-DE', 'currency', 'EUR'); // "19,99 €"`,
  };

  protected readonly api: readonly DocApiRow[] = [
    {
      name: 'wrNumber',
      description: '`Intl.NumberFormat` in `wrLocale()`. Takes a style or an options object.',
      type: "(value: number | string | null | undefined, styleOrOptions: WrNumberStyle | Intl.NumberFormatOptions = 'decimal', currency = 'USD') => string",
      default: '—',
    },
    {
      name: 'wrFormatNumber',
      description: 'The pipe as a function, in the locale given.',
      type: "(value: number | string | null | undefined, locale: string, styleOrOptions: WrNumberStyle | Intl.NumberFormatOptions = 'decimal', currency = 'USD') => string",
      default: '—',
    },
  ];
}
