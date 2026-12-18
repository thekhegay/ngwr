import { describe, expect, it } from 'vitest';

import { pageOfRoute, siblingsOf } from './deps';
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

  it('shows three of five, never a short second row', () => {
    expect(seeAlsoCount(5)).toBe(3);
  });

  it('caps at two full rows of three', () => {
    expect([6, 7, 8, 20].map(seeAlsoCount)).toEqual([6, 6, 6, 6]);
    expect(SEE_ALSO_MAX % 3).toBe(0);
  });
});

describe('the See also fill', () => {
  it('reaches three cards for a page with no links of its own', () => {
    const fill = siblingsOf('/reference/utils/wr-action');

    expect(fill.length).toBeGreaterThanOrEqual(3);
    expect(fill.every(page => page.route.startsWith('reference/utils/'))).toBe(true);
    expect(fill.map(page => page.route)).not.toContain('reference/utils/wr-action');
  });

  it('skips what the page already shows', () => {
    const fill = siblingsOf('/reference/utils/wr-action', ['reference/utils/wr-decimal'], 3);

    expect(fill).toHaveLength(3);
    expect(fill.map(page => page.route)).not.toContain('reference/utils/wr-decimal');
  });
});

describe('the icon set pages', () => {
  it('have a page entry and reach three cards', () => {
    for (const route of ['icons/lucide', 'icons/feather']) {
      expect(pageOfRoute(route)).not.toBeNull();
      const curated = RELATED[route] ?? [];
      const fill = siblingsOf(`/${route}`, [...curated], 3 - curated.length);
      expect(curated.length + fill.length).toBeGreaterThanOrEqual(3);
    }
  });
});
