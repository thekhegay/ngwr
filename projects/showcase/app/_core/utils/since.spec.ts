import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { WrSidebarEntry } from 'ngwr/sidebar';
import { NGWR_VERSION } from 'ngwr/version';
import { describe, expect, it } from 'vitest';

import * as SIDEBARS from '../../_layout/sidebar/configs';
import { sidebarEntries } from '../../_layout/sidebar/entries';
import { SINCE, UPDATED } from '../generated/since';

import { isNewIn, isNewLink, linkMark, markVersion, releaseLabel, routeKey, sinceOf, updatedOf } from './since';

import type { SidebarGroup } from '#types';

describe('the docs "new" rule', () => {
  it('marks a version on the current major', () => {
    expect(isNewIn('14.4.0', '14.4.0')).toBe(true);
    expect(isNewIn('14.0.0', '14.4.0')).toBe(true);
  });

  it('marks a version declared ahead of the release that carries it', () => {
    expect(isNewIn('14.5.0', '14.4.0')).toBe(true);
    expect(isNewIn('15.0.0', '14.4.0')).toBe(true);
  });

  it('keeps the mark across every minor and patch of the major', () => {
    expect(isNewIn('14.5.0', '14.5.3')).toBe(true);
    expect(isNewIn('14.5.0', '14.6.0')).toBe(true);
  });

  it('drops the mark once the next major ships', () => {
    expect(isNewIn('14.5.0', '15.0.0')).toBe(false);
  });

  it('does not mark an older major', () => {
    expect(isNewIn('13.2.0', '14.4.0')).toBe(false);
  });

  it('refuses to guess at a version it cannot parse', () => {
    expect(isNewIn('v14.5', '14.4.0')).toBe(false);
    expect(isNewIn('14.5', '14.4.0')).toBe(false);
  });

  // `release:prepare --bump=rc` writes `14.5.0-rc.0` into NGWR_VERSION, and a
  // rule that cannot read it drops every mark on the site for the length of the
  // candidate line — a total failure that names no page and no gate reports.
  it('keeps marking through a release-candidate line', () => {
    expect(isNewIn('14.5.0', '14.5.0-rc.1')).toBe(true);
    expect(isNewIn('14.5.0', '14.4.1-rc.0')).toBe(true);
    expect(isNewIn('14.5.0', '14.6.0-rc.0')).toBe(true);
    expect(isNewIn('15.0.0', '15.0.0-rc.0')).toBe(true);
    expect(isNewIn('14.5.0', '15.0.0-rc.0')).toBe(false);
  });

  // The live constant, not a literal: this is the only assertion that fails if
  // `release:prepare` ever writes a shape the rule cannot read.
  it('reads the version the library actually ships', () => {
    expect(isNewIn(NGWR_VERSION, NGWR_VERSION)).toBe(true);
  });

  it('shortens a zero patch and keeps a real one', () => {
    expect(releaseLabel('14.5.0')).toBe('v14.5');
    expect(releaseLabel('15.0.0')).toBe('v15');
    expect(releaseLabel('15.0.2')).toBe('v15.0.2');
    expect(releaseLabel('14.4.2')).toBe('v14.4.2');
  });

  it('keys a nav link by its route', () => {
    expect(routeKey('/reference/components/graph')).toBe('reference/components/graph');
  });

  it('answers nothing for a page that declares nothing', () => {
    expect(sinceOf('reference/components/button')).toBeNull();
  });

  it('reads the declared version out of the generated map', () => {
    expect(sinceOf('reference/components/graph')).toBe('14.5.0');
  });

  it('marks the graph link and not its neighbours', () => {
    expect(isNewLink('/reference/components/graph', '14.4.0')).toBe(true);
    expect(isNewLink('/reference/components/button', '14.4.0')).toBe(false);
    expect(isNewLink(undefined, '14.4.0')).toBe(false);
  });

  it('keeps a page new for the rest of its major', () => {
    expect(isNewLink('/reference/components/graph', '14.12.1')).toBe(true);
    expect(isNewLink('/reference/components/graph', '15.0.0')).toBe(false);
  });
});

describe('the docs "updated" mark', () => {
  it('reads it out of the generated map', () => {
    expect(updatedOf('guides/csp')).toBe('15.0.0');
    expect(updatedOf('reference/components/divider')).toBeNull();
  });

  // `updated` rides the same expiring rule as `since`, and the first release of a
  // major counts like any other: `updated="15.0.0"` stands until v16.
  it('marks an update for its whole major and drops it when the next one ships', () => {
    expect(linkMark('/guides/csp', '15.0.0')).toBe('updated');
    expect(linkMark('/guides/csp', '15.0.0-rc.1')).toBe('updated');
    expect(linkMark('/guides/csp', '15.2.0')).toBe('updated');
    expect(linkMark('/guides/csp', '16.0.0')).toBeNull();
  });

  it('gives a page one mark, and "new" wins over "updated"', () => {
    // `wrToClassList` declares since 14.11.0 and updated 16.0.0.
    expect(linkMark('/reference/utils/wr-to-class-list', '14.11.0')).toBe('new');
    expect(linkMark('/reference/utils/wr-to-class-list', '16.0.0')).toBe('updated');
    expect(linkMark('/reference/components/divider', '15.0.0')).toBeNull();
    expect(linkMark(undefined, '15.0.0')).toBeNull();
  });
});

/**
 * Which major counts as current: the later of `NGWR_VERSION`'s and the newest
 * one any page declares. On `next` the pages can declare the major ahead while
 * the constant still names the release `main` last shipped, and the nav is meant
 * to say what THAT major adds, not what the last one did.
 */
describe('the major the marks are judged against', () => {
  it('stays on the shipped major while nothing is declared on a later one', () => {
    const current = markVersion('15.0.1', ['14.5.0', '15.0.0', '15.1.0']);

    expect(current).toBe('15.0.1');
    expect(isNewIn('15.1.0', current)).toBe(true);
    expect(isNewIn('15.0.0', current)).toBe(true);
    expect(isNewIn('14.5.0', current)).toBe(false);
    expect(markVersion('15.0.1', [])).toBe('15.0.1');
  });

  it('hides the older major once a page declares the next one', () => {
    const current = markVersion('15.3.2', ['15.3.0', '16.0.0']);

    expect(current).toBe('16.0.0');
    expect(isNewIn('16.0.0', current)).toBe(true);
    expect(isNewIn('15.3.0', current)).toBe(false);
  });

  it('changes nothing across a minor, and lets the marks expire with the major', () => {
    expect(markVersion('15.1.0', ['15.0.0', '15.1.0'])).toBe('15.1.0');
    expect(markVersion('15.1.2', ['15.0.0', '15.1.0'])).toBe('15.1.2');
    expect(markVersion('15.1.0-rc.0', ['15.1.0'])).toBe('15.1.0-rc.0');
    expect(isNewIn('15.1.0', markVersion('15.1.0-rc.0', ['15.1.0']))).toBe(true);
    expect(isNewIn('15.1.0', markVersion('15.2.0', ['15.1.0']))).toBe(true);
    expect(isNewIn('15.1.0', markVersion('16.0.0', ['15.1.0']))).toBe(false);
  });

  // Fails closed on the constant, the way `isNewIn` always has: an unreadable
  // `NGWR_VERSION` takes every mark off rather than guessing at a major.
  it('passes an unreadable shipped version through and skips an unreadable declaration', () => {
    expect(markVersion('next', ['15.1.0'])).toBe('next');
    expect(markVersion('15.0.1', ['v99', '15.1'])).toBe('15.0.1');
  });

  it('runs the live constant and the live map through the rule', () => {
    const current = markVersion();

    expect(current).toBe(markVersion(NGWR_VERSION, [...Object.values(SINCE), ...Object.values(UPDATED)]));
    expect(isNewIn(current, current)).toBe(true);
    // Never behind the constant: the declarations can only move the major on.
    expect(isNewIn(current, NGWR_VERSION)).toBe(true);
  });

  // One declaration far ahead by mistake would move the major past every other
  // mark on the site, so a page may declare the next major at the latest.
  it('holds every declared version to the next major at the latest', () => {
    const major = Number(NGWR_VERSION.split('.')[0]);
    const declared = [...Object.values(SINCE), ...Object.values(UPDATED)] as string[];

    expect(declared.filter(version => Number(version.split('.')[0]) > major + 1)).toEqual([]);
  });

  it('steps every mark of the live map back once the next major is declared', () => {
    const ahead = markVersion('15.2.0', ['15.0.0', '16.0.0']);

    // The CSP guide was updated in 15.0, the MCP server page in 15.1.
    expect(linkMark('/guides/csp', '15.2.0')).toBe('updated');
    expect(linkMark('/docs/mcp-server', '15.2.0')).toBe('updated');
    expect(linkMark('/guides/csp', ahead)).toBeNull();
    expect(linkMark('/docs/mcp-server', ahead)).toBeNull();
  });
});

/**
 * Every row of every shipped sidebar config, groups with a `url` of their own
 * included, deduplicated by route — `configs/index.ts` re-exports
 * `REFERENCE_SIDEBAR` under seven cluster aliases, so a row reached through it
 * would otherwise be counted eight times.
 */
function navRows(): readonly { readonly title: string; readonly url?: string }[] {
  const rows = new Map<string, { title: string; url?: string }>();
  for (const config of Object.values(SIDEBARS as Record<string, readonly SidebarGroup[]>)) {
    for (const group of config) {
      if (group.url) rows.set(routeKey(group.url), { title: group.title, url: group.url });
      for (const link of group.children ?? []) {
        rows.set(link.url ? routeKey(link.url) : `${group.title}/${link.title}`, { title: link.title, url: link.url });
      }
    }
  }
  return [...rows.values()];
}

/**
 * The three surfaces that DRAW the rule above, and the generator that feeds it.
 *
 * The block above is the rule in isolation, and every one of its cases passes
 * with the feature deleted: strip the `@if` out of `doc-page.html` or
 * `doc-index.html`, or the badge out of the sidebar's `entries.ts`, and nothing
 * renders, while `pnpm lint`, `pnpm test` and `pnpm check:api-docs` all stay
 * green. Same for the generator — delete `scanSince()` and the committed map
 * simply stops being re-derived, which is the one failure `check:api-docs` was
 * extended to catch.
 *
 * **The two page surfaces are read as TEXT, and that is a constraint rather
 * than a preference.** The suite builds through `lib:build:development`, the
 * library target, which carries no `projects` Sass include path, so importing
 * any showcase component pulls in a `styleUrl` that opens `@use
 * 'lib/styles/breakpoints'` and the build fails before a single spec runs
 * (measured — the error names `doc-page.scss` and `doc-playground.scss`). So
 * these assertions cannot see a broken binding; what they can see, and what the
 * findings were about, is a hunk that is no longer there at all.
 *
 * The nav half is real behaviour, though: the sidebar's marks are decided in
 * `sidebarEntries()`, plain data with no component around it, so the shipped
 * configs run through the very function that hands `<wr-sidebar>` its badges.
 */
describe('the surfaces that draw it', () => {
  const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');
  const squashed = (path: string): string => read(path).replace(/\s+/g, ' ');

  // The join the whole feature rests on: the generator writes a ROUTE and both
  // readers look up the route a nav row carries. Keyed by the page's directory
  // instead, `reference/components/qr` (route `/reference/components/qrcode`)
  // writes an entry nothing ever reads, with both halves reporting success.
  // If a page ever declares a version and belongs in NO nav, its own line still
  // prints and this assertion is the thing to widen — deliberately.
  it('keys the map by something a nav row can look up', () => {
    const linked = new Set(navRows().flatMap(row => (row.url ? [routeKey(row.url)] : [])));

    for (const map of [SINCE, UPDATED]) {
      const declared = Object.keys(map);
      expect(declared.length).toBeGreaterThan(0);
      expect(declared.filter(route => !linked.has(route))).toEqual([]);
    }
  });

  it('marks the rows the map declares for the current major, and no others', () => {
    const marked = navRows()
      .filter(row => isNewLink(row.url, '14.4.0'))
      .map(row => row.title);

    // Sidebar order: the configs as `configs/index.ts` exports them, so the
    // animations group by group (backgrounds, interaction, text) before the charts group by
    // group (building blocks, comparison, distribution, part to whole, single value,
    // trend), alphabetical inside one.
    expect(marked).toEqual([
      'Aurora',
      'Dot Grid',
      'Flow Lines',
      'Ripple Grid',
      'Thread Lines',
      'Click Sparks',
      'Confetti',
      'Fluid Cursor',
      'Glow Border',
      'Marquee',
      'Spotlight',
      'Tilt',
      'Blur Reveal',
      'Decode',
      'Destruct',
      'Falling Letters',
      'Glitch',
      'Gradient Flow',
      'Orbit',
      'Reveal',
      'Rotate Reveal',
      'Shimmer',
      'Typewriter',
      'Chart Legend',
      'Funnel Chart',
      'Radar Chart',
      'Waterfall Chart',
      'Box Plot',
      'Heatmap Chart',
      'Scatter Chart',
      'Treemap Chart',
      'Bullet Chart',
      'Candlestick Chart',
      'Locale Switch',
      'Theme Switch',
      'Graph',
      'Comment',
      'Copy Value',
      'Date Stamp',
      'Load State',
      'Editor',
      'Resizable',
      'Bottom Nav',
      'wrBusy',
      'wrFitText',
      'wrInView',
      'wrSlot',
      'wrDuration',
      'wrInitials',
      'wrList',
      'wrRelativeTime',
      'wrFocusFirstInvalid',
      'wrHttpErrorText',
      'wrResolveCssColor',
      'wrToClassList',
      'wrTypeahead',
      'wrAction',
      'wrDecimal',
      'wrDownloadBlob',
      'wrElementSize',
      'wrInitials',
      'wrSlug',
      'wrPoll',
      'wrQueryParam',
      'wrQueryParams',
      'withRenderOnNavigation',
      'wrFeature',
      'WR_LIVE_LOCALE',
      'Overview',
      'Ramsive',
      'Brockinger',
      'Rodkovsky',
      'Danneburn',
      'Tanakoike',
      'Beckston',
      'Ratzlaff',
      'Kare',
      'Tufte',
      'Yamaeda',
      'Imhof',
      'Howlivan',
      'Oxendrup',
      'Dreybass',
      'Wisskho',
      'Chaudring',
      'Herkins',
      'Scrollbar',
      'State in the address',
      'Eject a component',
    ]);
  });

  // Both shapes a sidebar row comes in: a child row inside a group, and a
  // top-level group that carries a `url` instead of `children` (the shape every
  // /icons row has). The second had no mark at all once, while the index pages
  // list exactly those groups as ordinary links and marked them — the one way
  // the two surfaces could disagree about what is new.
  it('gives the sidebar the same marks, in both row shapes', () => {
    const titles = new Map<string, string>();
    const visit = (entries: readonly WrSidebarEntry[]): void => {
      for (const entry of entries) {
        if ('children' in entry) visit(entry.children);
        else if ('action' in entry) continue;
        else if (entry.badge?.text === 'New') titles.set(entry.url.join('/'), entry.title);
      }
    };
    for (const config of Object.values(SIDEBARS as Record<string, readonly SidebarGroup[]>)) {
      visit(sidebarEntries(config, '14.4.0'));
    }
    const expected = navRows()
      .filter(row => isNewLink(row.url, '14.4.0'))
      .map(row => row.title);

    expect([...titles.values()].sort()).toEqual([...expected].sort());
    expect(sidebarEntries([{ title: 'Graph', url: '/reference/components/graph' }], '14.4.0')).toEqual([
      { title: 'Graph', url: ['/reference/components/graph'], badge: { text: 'New', tone: 'primary' } },
    ]);
  });

  // `Optional` wins a row, since a version mark would hide it for a whole major.
  // WrMeta sits in a mixed group and declares 15.0.0; every pipe is optional, so
  // the group says it once and wrDate keeps its mark.
  it('gives an optional row its badge over a version mark, unless its group said it', () => {
    const meta = { title: 'WrMeta', url: '/reference/services/meta' };
    const button = { title: 'Button', url: '/reference/components/button' };
    const [mixed, pipes] = sidebarEntries(
      [
        { title: 'Mixed', children: [meta, button] },
        { title: 'Pipes', children: [{ title: 'wrDate', url: '/reference/pipes/wr-date' }] },
      ],
      '15.0.0'
    );

    expect(linkMark(meta.url, '15.0.0')).toBe('updated');
    expect('children' in mixed && mixed.children[0]).toMatchObject({ badge: { text: 'Optional' } });
    expect(pipes).toMatchObject({ badge: { text: 'Optional' } });
    expect('children' in pipes && pipes.children[0]).toMatchObject({ badge: { text: 'Updated' } });
  });

  it('gives the sidebar every "updated" mark the rule gives a row', () => {
    const badges = new Map<string, string>();
    const visit = (entries: readonly WrSidebarEntry[]): void => {
      for (const entry of entries) {
        if ('children' in entry) visit(entry.children);
        else if ('action' in entry) continue;
        else if (entry.badge && entry.url.length > 0) badges.set(routeKey(String(entry.url[0])), entry.badge.text);
      }
    };
    for (const config of Object.values(SIDEBARS as Record<string, readonly SidebarGroup[]>)) {
      visit(sidebarEntries(config, '15.0.0'));
    }
    const expected = navRows()
      .filter(row => linkMark(row.url, '15.0.0') === 'updated')
      .map(row => routeKey(row.url ?? ''))
      .filter(route => badges.get(route) !== 'Optional')
      .sort();
    const drawn = [...badges]
      .filter(([, badge]) => badge === 'Updated')
      .map(([route]) => route)
      .sort();

    expect(drawn).toEqual(expected);
    expect(drawn.length).toBeGreaterThan(0);
  });

  // With no major pinned, every surface judges against `markVersion()`: the
  // newest declared major or the shipped one, whichever is later. So no row of
  // an older major is marked while a page declares a newer one, which is where
  // `next` sits once it holds a major.
  it('marks only the newest declared major when nothing pins one', () => {
    const declared = [...Object.values(SINCE), ...Object.values(UPDATED)] as string[];
    const newestDeclared = markVersion('0.0.0', declared);
    const marked = navRows().filter(row => linkMark(row.url) !== null);

    for (const row of marked) {
      const route = routeKey(row.url ?? '');
      const version = linkMark(row.url) === 'new' ? sinceOf(route) : updatedOf(route);
      expect(isNewIn(version ?? '', newestDeclared)).toBe(true);
      expect(linkMark(row.url)).toBe(linkMark(row.url, markVersion()));
    }

    const badges: string[] = [];
    const optional: string[] = [];
    const visit = (entries: readonly WrSidebarEntry[]): void => {
      for (const entry of entries) {
        if ('children' in entry) visit(entry.children);
        else if ('action' in entry) continue;
        else if (entry.badge?.text === 'New' || entry.badge?.text === 'Updated') badges.push(String(entry.url[0]));
        else if (entry.badge?.text === 'Optional') optional.push(String(entry.url[0]));
      }
    };
    for (const config of Object.values(SIDEBARS as Record<string, readonly SidebarGroup[]>))
      visit(sidebarEntries(config));

    const expected = marked.map(row => row.url ?? '').filter(url => !optional.includes(url));

    expect([...new Set(badges)].sort()).toEqual(expected.sort());
  });

  it('draws the same marks on the cluster index pages', () => {
    const html = squashed('projects/showcase/app/_core/components/doc-index/doc-index.html');

    expect(html).toMatch(/@let linkMark = mark\(link\);/);
    expect(html).toMatch(/@if \(linkMark\) \{ <span class="index__sep">,&nbsp;<\/span> <small class="index__badge"/);
    for (const mark of ['new', 'updated']) {
      expect(html).toContain(`[class.index__badge--${mark}]="linkMark === '${mark}'"`);
    }
    expect(html).not.toContain('removed');
  });

  // The two marks share a box and must not share a tone. `new` is the one thing
  // on the page a reader scanning for this major should catch, so it is a
  // filled intent; `soon` is an aside about a page that is not there yet, and
  // giving it the same chip puts every planned row in front of the live ones.
  // The tone is a modifier precisely so the difference cannot be lost to a later
  // tidy-up of "two rules that look the same".
  it('leaves the `soon` chip quiet — only `new` wears the loud tone', () => {
    const [group] = sidebarEntries(
      [
        {
          title: 'Planned',
          children: [
            { title: 'Signature pad', disabled: true },
            { title: 'Graph', url: '/reference/components/graph' },
          ],
        },
      ],
      '14.4.0'
    );
    const [soon, fresh] = 'children' in group ? group.children : [];

    expect(soon).toEqual({ title: 'Signature pad', url: [], disabled: true, badge: { text: 'Soon', tone: 'neutral' } });
    expect(fresh).toMatchObject({ badge: { text: 'New', tone: 'primary' } });
  });

  it('prints the version on the page, beside the title rather than inside it', () => {
    const html = squashed('projects/showcase/app/_core/components/doc-page/doc-page.html');

    // The shimmer sits on a span inside the badge: the badge paints the frame, the
    // span holds only the text the band crosses.
    expect(html).toMatch(
      /@if \(addedIn\(\); as added\) \{ <wr-badge class="since"[^>]*><span wrShimmer>\{\{ added \}\}<\/span><\/wr-badge ?>/
    );
    expect(html).toMatch(
      /@if \(updatedIn\(\); as updated\) \{ <wr-badge class="since"[^>]*>\{\{ updated \}\}<\/wr-badge>/
    );
    expect(html).toMatch(/<h1 [^>]*class="title">\{\{ title\(\) \}\}<\/h1>/);
  });

  // One rule, not a copy per surface — the property `linkMark()` exists for.
  it('runs both nav surfaces off the shared rule', () => {
    for (const file of [
      'projects/showcase/app/_layout/sidebar/entries.ts',
      'projects/showcase/app/_core/components/doc-index/doc-index.ts',
    ]) {
      expect(read(file)).toMatch(/import \{[^}]*\blinkMark\b[^}]*\} from '#core\/utils';/);
    }
  });

  // Nothing gated the gate: `check:api-docs` re-derives the map, and with
  // `scanMarks()` / `staleMarks()` deleted the committed file would sit there
  // unread and every gate would stay green.
  it('re-derives the map from the pages on every check', () => {
    const generator = read('scripts/gen/api-docs.ts');

    expect(generator.match(/\bscanMarks\(pageRoutes\)/g)).toHaveLength(2);
    expect(generator).toMatch(/\bstaleMarks\(marks\.marks\)/);
    expect(generator).toMatch(/file: SINCE_FILE,\s*content: serializeMarks\(marks\.marks\)/);
    expect(generator).toMatch(/const MARKS = \['since', 'updated'\] as const;/);
  });
});
