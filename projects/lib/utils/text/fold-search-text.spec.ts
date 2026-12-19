import { describe, expect, it } from 'vitest';

import { wrFoldSearchText } from './fold-search-text';

describe('wrFoldSearchText', () => {
  it('folds case', () => {
    expect(wrFoldSearchText('Berlin')).toBe('berlin');
  });

  it('strips combining marks, so an accented text matches its plain query', () => {
    expect(wrFoldSearchText('José')).toBe(wrFoldSearchText('Jose'));
    expect(wrFoldSearchText('Артём')).toBe(wrFoldSearchText('Артем'));
    expect(wrFoldSearchText('Zoë')).toBe('zoe');
  });

  it('leaves an empty text empty', () => {
    expect(wrFoldSearchText('')).toBe('');
  });
});
