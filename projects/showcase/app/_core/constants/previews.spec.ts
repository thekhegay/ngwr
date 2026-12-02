import { describe, expect, it } from 'vitest';

import { ANIMATIONS_SIDEBAR } from '../../_layout/sidebar/configs/animations.config';
import { COMPONENT_GROUPS } from '../../_layout/sidebar/configs/components.config';

import { PREVIEWS } from './previews';

/**
 * A catalog page draws cards only when every one of its links has a preview,
 * so one missing entry turns the whole catalog back into a list of links, and
 * a preview with no link is never rendered. Neither fails a build.
 */
describe('the preview map', () => {
  const links = [...COMPONENT_GROUPS, ...ANIMATIONS_SIDEBAR].flatMap(group =>
    (group.children ?? []).flatMap(link => (link.url ? [link.url] : []))
  );

  it('has a preview for every component and animation link in the sidebar', () => {
    expect(links.filter(url => !Object.hasOwn(PREVIEWS, url))).toEqual([]);
  });

  it('has no preview without a sidebar link', () => {
    expect(Object.keys(PREVIEWS).filter(url => !links.includes(url))).toEqual([]);
  });

  it('lists every link once', () => {
    expect(links.filter((url, i) => links.indexOf(url) !== i)).toEqual([]);
  });
});
