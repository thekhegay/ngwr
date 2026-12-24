/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/*
 * A component that reads an attribute to learn what the consumer wrote must not
 * read back what it wrote itself on the server: the browser hydrates that
 * element with both already on it. The server marks its own, and the browser
 * takes them off before it looks.
 */

const MARK = 'data-wr-ssr';

const marked = (el: Element): string[] => el.getAttribute(MARK)?.split(' ') ?? [];

/**
 * On the server, before writing `names` on `el`: record those the element does
 * not carry yet, which are the ones about to be ours.
 *
 * @internal
 */
export function wrMarkServerAttrs(el: Element, names: readonly string[]): void {
  const added = names.filter(name => !el.hasAttribute(name));
  if (added.length) el.setAttribute(MARK, [...new Set([...marked(el), ...added])].join(' '));
}

/**
 * In the browser, before the first read: take off what the server's render put
 * on `el`, of `names`.
 *
 * @internal
 */
export function wrDropServerAttrs(el: Element, names: readonly string[]): void {
  const all = marked(el);
  if (!all.length) return;

  for (const name of names) if (all.includes(name)) el.removeAttribute(name);
  const rest = all.filter(name => !names.includes(name));
  if (rest.length) el.setAttribute(MARK, rest.join(' '));
  else el.removeAttribute(MARK);
}
