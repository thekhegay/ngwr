import { describe, expect, it } from 'vitest';

import { wrSlug } from './slug';

describe('wrSlug', () => {
  it('lower-cases Latin words and joins them with one hyphen', () => {
    expect(wrSlug('What it costs to adopt')).toBe('what-it-costs-to-adopt');
    expect(wrSlug('Signal Forms')).toBe('signal-forms');
    expect(wrSlug('API')).toBe('api');
  });

  it('turns a run of punctuation or whitespace into one hyphen', () => {
    expect(wrSlug('Data & charts')).toBe('data-charts');
    expect(wrSlug('Data / charts')).toBe('data-charts');
    expect(wrSlug('a -- b__c \t\n d')).toBe('a-b-c-d');
    expect(wrSlug("don't stop")).toBe('don-t-stop');
    expect(wrSlug('wr-select')).toBe('wr-select');
  });

  it('drops what leads and trails', () => {
    expect(wrSlug('  hello world  ')).toBe('hello-world');
    expect(wrSlug('...hello!?')).toBe('hello');
    expect(wrSlug('--- (hello) ---')).toBe('hello');
  });

  it('keeps Cyrillic letters, Russian and Kazakh', () => {
    expect(wrSlug('Привет, мир!')).toBe('привет-мир');
    expect(wrSlug('Привет мир')).toBe('привет-мир');
    expect(wrSlug('Зелёный Чай')).toBe('зелёный-чай');
    expect(wrSlug('Қазақстан Республикасы')).toBe('қазақстан-республикасы');
    expect(wrSlug('Әлем, сәлем!')).toBe('әлем-сәлем');
  });

  it('keeps a diacritic, composed or as a combining mark', () => {
    expect(wrSlug('Café au lait')).toBe('café-au-lait');
    expect(wrSlug('Café au lait')).toBe('café-au-lait');
    expect(wrSlug('Ñandú Über')).toBe('ñandú-über');
    // No composed form exists for this pair, so the mark stays a mark.
    expect(wrSlug('x́ y')).toBe('x́-y');
    expect(wrSlug('Русский край')).toBe('русский-край');
  });

  it('keeps Devanagari letters with their vowel marks', () => {
    expect(wrSlug('नमस्ते दुनिया')).toBe('नमस्ते-दुनिया');
    expect(wrSlug('हिन्दी, भाषा!')).toBe('हिन्दी-भाषा');
  });

  it('folds a full-width or ligature form through NFKC', () => {
    expect(wrSlug('ＡＢＣ　１２３')).toBe('abc-123');
    expect(wrSlug('ﬁne ofﬁce')).toBe('fine-office');
    expect(wrSlug('Ｈｅｌｌｏ！')).toBe('hello');
  });

  it('counts a digit', () => {
    expect(wrSlug('Angular 22')).toBe('angular-22');
    expect(wrSlug('v16.9.0')).toBe('v16-9-0');
    expect(wrSlug('2026')).toBe('2026');
    expect(wrSlug('٣ أشياء')).toBe('٣-أشياء');
  });

  it('gives nothing for nothing, without throwing', () => {
    expect(wrSlug(null)).toBe('');
    expect(wrSlug(undefined)).toBe('');
    expect(wrSlug('')).toBe('');
    expect(wrSlug('   ')).toBe('');
    expect(wrSlug('...')).toBe('');
    expect(wrSlug('- & -')).toBe('');
    // The sun is dropped, and its variation selector is a mark with nothing to sit on.
    expect(wrSlug('\u2600\uFE0F')).toBe('');
  });

  it('joins with the separator given', () => {
    expect(wrSlug('Data & charts', { separator: '_' })).toBe('data_charts');
    expect(wrSlug('  Data & charts!  ', { separator: '.' })).toBe('data.charts');
    expect(wrSlug('Signal Forms', { separator: '' })).toBe('signalforms');
    expect(wrSlug('...', { separator: '_' })).toBe('');
  });

  it('drops a word of marks alone between two words', () => {
    expect(wrSlug('sun \u2600\uFE0F day')).toBe('sun-day');
  });

  it('caps the length at a word boundary', () => {
    expect(wrSlug('What it costs to adopt', { maxLength: 14 })).toBe('what-it-costs');
    expect(wrSlug('What it costs to adopt', { maxLength: 13 })).toBe('what-it-costs');
    expect(wrSlug('What it costs to adopt', { maxLength: 100 })).toBe('what-it-costs-to-adopt');
    expect(wrSlug('Data & charts', { separator: '___', maxLength: 6 })).toBe('data');
  });

  it('keeps a zero-width joiner inside a word and drops one at an edge', () => {
    expect(wrSlug('می\u200Cخواهم')).toBe('می\u200Cخواهم');
    expect(wrSlug('\u200Cab\u200D cd')).toBe('ab-cd');
  });

  it('keeps a joiner between a letter and a digit, and none at the end of a cut word', () => {
    expect(wrSlug('a\u200C1')).toBe('a\u200C1');
    expect(wrSlug('می\u200Cخواهم', { maxLength: 3 })).toBe('می');
  });

  it('splits a long run of joiners in linear time', () => {
    const started = performance.now();
    expect(wrSlug(`a${'\u200D'.repeat(20_000)}b`)).toBe(`a${'\u200D'.repeat(20_000)}b`);
    expect(performance.now() - started).toBeLessThan(500);
  });

  it('writes a Turkish dotted capital I as a plain i, and keeps a dot already on a small i', () => {
    expect(wrSlug('İstanbul')).toBe('istanbul');
    expect(wrSlug('i\u0307x')).toBe('i\u0307x');
  });

  it('cuts a first word longer than the limit between graphemes', () => {
    expect(wrSlug('Internationalization guide', { maxLength: 5 })).toBe('inter');
    // `x` with an acute has no composed form: one grapheme of two code units, never half of it.
    expect(wrSlug('x\u0301x\u0301', { maxLength: 3 })).toBe('x\u0301');
    expect(wrSlug('Hello', { maxLength: 0 })).toBe('');
  });
});
