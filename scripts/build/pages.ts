/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * Turns a built showcase into the tree Cloudflare Pages serves.
 *
 * Every prerendered route is `route/index.html`, and its canonical URL has no
 * trailing slash. Pages answers `/route` with a 308 to `/route/` when only
 * `route/index.html` exists, and serves it directly from `route.html`, so each
 * `dir/index.html` becomes `dir.html`. The root `index.html` stays, and so does
 * the root page of a top-level archive directory (`v15`, `v15.1`, `v15-rc`).
 *
 * A path with no file gets the top-level `404.html`, a copy of the root
 * `index.html`: the app draws its not-found page, and the status is a 404. Pages
 * never caches that answer. Without the file it would answer with the home page
 * and a 200, and the immutable rule of a missing `/chunk-*` would keep that page
 * in the browser for a year. The routes the app renders in the browser only have
 * no file either, so `_redirects` sends them to the root page with a 200.
 *
 * Production also carries the archived majors, each a whole site in its own
 * `vNN/`. An unknown path under one must get that archive's app, not the
 * current one. A `/vNN/* /vNN/index.html 200` rule cannot do it: Pages applies
 * a rule before it looks for a file, so the archive's own pages and bundles
 * would come back as its home page. The archive gets a `404.html` copy of its
 * `index.html` instead, which Pages serves for a path with no file, with a 404.
 *
 * The source is copied and never changed. This file imports only Node
 * built-ins, so the deploy job runs it with plain `node` and installs nothing.
 *
 * Usage:
 *   pnpm tsx scripts/build/pages.ts --site=next <source> <target>
 */

import { copyFileSync, cpSync, existsSync, readdirSync, renameSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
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

/** Majors whose archives were withdrawn: the path and everything under it go to the home page. */
const WITHDRAWN = [7, 8, 9, 10, 11, 12, 13, 14].map(major => `v${major}`);
const HOME = 'https://ngwr.dev/';

/**
 * The `RenderMode.Client` routes of `projects/showcase/app/app.routes.server.ts`,
 * in its own syntax. `app.routes.server.spec.ts` holds the two lists together.
 */
const CLIENT_ROUTES = [
  'getting-started/**',
  'tokens/**',
  'translate/**',
  'typography/**',
  'components/**',
  'directives/**',
  'pipes/**',
  'services/**',
  'utils/**',
  'validators/**',
  'interfaces/**',
  'types/**',
  'start/**',
  'docs/components/**',
  'docs/getting-started/**',
  'docs/core/**',
  'icons/tabler',
  'icons/phosphor',
  'icons/heroicons',
  'icons/iconoir',
  'icons/radix',
  'icons/bootstrap',
];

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

/** Gives each top-level archive a `404.html`, its own `index.html`; returns the archives. */
function archiveFallbacks(root: string): string[] {
  const archives = readdirSync(root)
    .filter(name => ARCHIVE_DIR.test(name) && existsSync(join(root, name, 'index.html')))
    .sort();

  for (const name of archives) {
    const fallback = join(root, name, '404.html');
    if (!existsSync(fallback)) copyFileSync(join(root, name, 'index.html'), fallback);
  }
  return archives;
}

/** The `_redirects` rules of a site: the exact paths first, as Pages asks. */
function redirects(site: Site, root: string): string[] {
  const withdrawn = site === 'prod' ? WITHDRAWN : [];
  for (const name of withdrawn) {
    if (existsSync(join(root, name))) fail(`${name} exists, and /${name} is redirected to ${HOME}`);
  }

  // A rule wins over a file, so a route with a page of its own must not be here.
  const trees = CLIENT_ROUTES.filter(route => route.endsWith('/**')).map(route => route.slice(0, -3));
  const leaves = CLIENT_ROUTES.filter(route => !route.endsWith('/**'));
  const paths = CLIENT_ROUTES.map(route => route.replace(/\/\*\*$/, ''));
  for (const path of paths) {
    if (existsSync(join(root, path))) fail(`${path} has files, and CLIENT_ROUTES sends it to the root page`);
  }

  return [
    ...withdrawn.map(name => `/${name} ${HOME} 301`),
    ...paths.map(path => `/${path} / 200`),
    // Pages drops the slash of a path with a file by itself; a rule is exact.
    ...leaves.map(path => `/${path}/ /${path} 308`),
    ...withdrawn.map(name => `/${name}/* ${HOME} 301`),
    ...trees.map(path => `/${path}/* / 200`),
  ];
}

/** The `_headers` rules of a site, a blank line between them. */
function headers(site: Site, root: string): string[] {
  // A rule is a prefix, so it must cover hashed bundles and nothing else.
  for (const name of readdirSync(root)) {
    if (!HASHED_PREFIXES.some(prefix => name.startsWith(`${prefix}-`))) continue;
    if (!HASHED_FILE.test(name) || !statSync(join(root, name)).isFile()) {
      fail(`${name} would be cached as an immutable bundle, and it is not a .js or .css file`);
    }
  }

  const everywhere = [
    // Pages builds a `Link` header from each `<link rel="modulepreload">` and ignores
    // `<base href>`, so a nested page would ask for its chunks beside itself.
    '! Link',
    // Production is indexed, and an archive says noindex in its own HTML.
    ...(site === 'next' ? ['X-Robots-Tag: noindex, follow'] : []),
  ];

  return [
    ['/*', ...everywhere].join('\n  '),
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
  const moves = redirects(site, source);

  cpSync(source, target, { recursive: true });
  stdout.write(`✓ Copied ${source} to ${target}\n`);

  const flattened = flatten(target);
  if (flattened === 0) fail(`${source} has no route/index.html to flatten`);
  stdout.write(`✓ Flattened ${flattened} route(s) from dir/index.html to dir.html\n`);

  if (site === 'prod') {
    const archives = archiveFallbacks(target);
    stdout.write(`✓ Gave ${archives.length} archive(s) a 404.html: ${archives.join(', ') || 'none'}\n`);
  }

  copyFileSync(join(target, 'index.html'), join(target, '404.html'));
  stdout.write('✓ Copied index.html to 404.html\n');

  writeFileSync(join(target, '_headers'), `${rules.join('\n\n')}\n`);
  stdout.write(`✓ Wrote ${rules.length} rule(s) to _headers\n`);

  writeFileSync(join(target, '_redirects'), `${moves.join('\n')}\n`);
  stdout.write(`✓ Wrote ${moves.length} rule(s) to _redirects\n`);
}

try {
  main();
} catch (e) {
  if (!(e instanceof PagesError)) throw e;
  stderr.write(`✘ pages: ${e.message}\n`);
  exit(1);
}
