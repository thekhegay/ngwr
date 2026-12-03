import { describe, expect, it } from 'vitest';

import { COMPATIBILITY } from './compatibility';

import { QUALITY } from '#core/generated/quality';

/** Majors a row covers, newest first: `16.x` is one, `7.x to 13.x` is seven. */
function majors(row: string): number[] {
  const bounds = [...row.matchAll(/(\d+)\.x/g)].map(match => Number(match[1]));
  const last = bounds[bounds.length - 1];
  return Array.from({ length: last - bounds[0] + 1 }, (_, i) => last - i);
}

describe('the compatibility table', () => {
  it('has every major from the current one down to 5, once and in order', () => {
    const current = Number(QUALITY.version.split('.')[0]);
    const expected = Array.from({ length: current - 4 }, (_, i) => current - i);

    expect(COMPATIBILITY.flatMap(row => majors(row.ngwr))).toEqual(expected);
  });
});
