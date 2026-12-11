/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * Turns a built showcase into the tree Cloudflare Pages serves the way the
 * origin server does.
 *
 * Every prerendered route is `route/index.html`, and its canonical URL has no
 * trailing slash. Pages answers `/route` with a 308 to `/route/` when only
 * `route/index.html` exists, and serves it directly from `route.html`, so each
 * `dir/index.html` becomes `dir.html`. The root `index.html` stays, and so does
 * the root page of a top-level archive directory (`v15`, `v15.1`, `v15-rc`).
 *
 * An unknown path falls back to the root `index.html` with a 200 only while the
 * deployment has no top-level `404.html`, so one is refused.
 *
 * The source is copied and never changed: the same build is also deployed as
 * it is. This file imports only Node built-ins, so the deploy job runs it with
 * plain `node` and installs nothing.
 *
 * Usage:
 *   pnpm tsx scripts/build/pages.ts --site=next <source> <target>
 */

import { cpSync, existsSync, readdirSync, renameSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';
import { parseArgs } from 'node:util';

const USAGE = 'tsx scripts/build/pages.ts --site=next|prod <source> <target>';
const SITES = ['next', 'prod'] as const;
type Site = (typeof SITES)[number];

const ARCHIVE_DIR = /^v[0-9]+(?:\.[0-9]+)*(?:-rc(?:\.[0-9]+)?)?$/;

/** Content-hashed bundles at the top level; the names never repeat with other content. */
const HASHED_PREFIXES = ['chunk', 'main', 'polyfills', 'styles'] as const;
const HASHED_FILE = /\.(?:js|css)$/;
const IMMUTABLE = 'Cache-Control: public, max-age=31536000, immutable';

class PagesError extends Error {}

function fail(message: string): never {
  throw new PagesError(message);
}

/** Moves each `dir/index.html` to `dir.html`; returns how many moved. */
function flatten(root: string): number {
  const pages = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter(path => basename(path) === 'index.html')
    .map(path => dirname(path))
    .filter(dir => dir !== '.' && !(ARCHIVE_DIR.test(dir) && !dir.includes(sep)))
    .sort();

  for (const dir of pages) {
    const flat = join(root, `${dir}.html`);
    if (existsSync(flat)) fail(`${dir}.html already exists beside ${join(dir, 'index.html')}`);
    renameSync(join(root, dir, 'index.html'), flat);
    if (readdirSync(join(root, dir)).length === 0) rmdirSync(join(root, dir));
  }
  return pages.length;
}

/** The `_headers` rules of a site, a blank line between them. */
function headers(site: Site, root: string): string[] {
  if (site === 'prod') fail('--site=prod is not implemented yet');

  // A rule is a prefix, so it must cover hashed bundles and nothing else.
  for (const name of readdirSync(root)) {
    if (!HASHED_PREFIXES.some(prefix => name.startsWith(`${prefix}-`))) continue;
    if (!HASHED_FILE.test(name) || !statSync(join(root, name)).isFile()) {
      fail(`${name} would be cached as an immutable bundle, and it is not a .js or .css file`);
    }
  }

  return [
    '/*\n  X-Robots-Tag: noindex, follow',
    ...HASHED_PREFIXES.map(prefix => `/${prefix}-*\n  ${IMMUTABLE}`),
    `/assets/*\n  ${IMMUTABLE}`,
  ];
}

function main(): void {
  const { values, positionals } = (() => {
    try {
      return parseArgs({ args: argv.slice(2), options: { site: { type: 'string' } }, allowPositionals: true });
    } catch (e) {
      return fail(`${(e as Error).message}\nUsage: ${USAGE}`);
    }
  })();
  const site = SITES.find(name => name === values.site);
  if (!site || positionals.length !== 2) fail(`Usage: ${USAGE}`);

  const [source, target] = positionals.map(path => resolve(path));
  if (!existsSync(join(source, 'index.html'))) fail(`${source} has no index.html`);
  if (!relative(source, target).startsWith('..')) fail(`${target} is inside ${source}`);
  if (existsSync(target)) fail(`${target} already exists`);
  for (const name of ['404.html', '_headers', '_redirects']) {
    if (existsSync(join(source, name))) fail(`${source} has a top-level ${name}, which changes what Pages serves`);
  }

  // Before the copy, so a site with no rules yet leaves nothing behind.
  const rules = headers(site, source);

  cpSync(source, target, { recursive: true });
  stdout.write(`✓ Copied ${source} to ${target}\n`);

  const flattened = flatten(target);
  if (flattened === 0) fail(`${source} has no route/index.html to flatten`);
  stdout.write(`✓ Flattened ${flattened} route(s) from dir/index.html to dir.html\n`);

  writeFileSync(join(target, '_headers'), `${rules.join('\n\n')}\n`);
  stdout.write(`✓ Wrote ${rules.length} rule(s) to _headers\n`);
}

try {
  main();
} catch (e) {
  if (!(e instanceof PagesError)) throw e;
  stderr.write(`✘ pages: ${e.message}\n`);
  exit(1);
}
