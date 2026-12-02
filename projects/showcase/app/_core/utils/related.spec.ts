import { describe, expect, it } from 'vitest';

import { pageOfRoute } from './deps';
import { RELATED, SEE_ALSO_MAX, seeAlsoCount } from './related';

/**
 * `relatedOf()` drops a candidate the site serves no page for, silently, so a
 * curated See also link to a route outside `DOC_ROUTES` renders as nothing and
 * no build says so. One shipped that way: a curated link named `icons/feather`,
 * which is the shared svg-only gallery and has no page entry.
 */
describe('the curated See also map', () => {
  it('keys every entry by a page the site serves', () => {
    expect(Object.keys(RELATED).filter(route => pageOfRoute(route) === null)).toEqual([]);
  });

  it('points every link at a page the site serves', () => {
    const dead = Object.entries(RELATED).flatMap(([route, links]) =>
      links.filter(link => pageOfRoute(link) === null).map(link => `${route} -> ${link}`)
    );

    expect(dead).toEqual([]);
  });
});

describe('the See also card count', () => {
  it('shows what there is up to three cards', () => {
    expect([0, 1, 2, 3].map(seeAlsoCount)).toEqual([0, 1, 2, 3]);
  });

  it('shows three of four, so no card sits alone on a second row', () => {
    expect(seeAlsoCount(4)).toBe(3);
  });

  it('keeps five, a row of three over a row of two', () => {
    expect(seeAlsoCount(5)).toBe(5);
  });

  it('caps at two full rows of three', () => {
    expect([6, 7, 8, 20].map(seeAlsoCount)).toEqual([6, 6, 6, 6]);
    expect(SEE_ALSO_MAX % 3).toBe(0);
  });
});
