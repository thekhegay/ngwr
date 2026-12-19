/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * Compiles the lib's schematic source and stages collection.json / schema
 * JSON files alongside the generated JS, so the published tarball contains
 * a runnable `ng add` collection.
 *
 * Layout produced under `dist/lib/schematics/`:
 *
 *   collection.json
 *   migrations.json
 *   package.json              — pins the folder to CommonJS
 *   <generator>/              — ng-add, use, provider, icon-set,
 *     index.js                  component-style, page, eject
 *     schema.json
 *   use/symbol-map.json       — generated from a public-api scan
 *   utility/global-styles.js  — shared by component-style, page, use and
 *                               ng-add; reads `../../package.json`, the ngwr
 *                               manifest the folder ships in, for which entry
 *                               points have a `sass` condition
 *   migrations/vN/            — one dir per `ng update` migration, whichever
 *                               majors `migrations.json` registers; `tsc -p`
 *                               compiles the whole tree, so a new one needs no
 *                               edit here
 *
 * Wired into `build:lib` so local builds and CI ship the same artifact.
 *
 * Usage:
 *   pnpm tsx scripts/build/schematics.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { buildSymbolMap } from '../lib/build-symbol-map';
import { copyInto } from '../lib/fs/copy-into';
import { info } from '../lib/log/info';
import { DIST_LIB_PATH, requireBuiltLib } from '../lib/paths/dist-lib';
import { ROOT_PATH } from '../lib/paths/root';
import { tsc } from '../lib/run/step';

const SRC = resolve(ROOT_PATH, 'projects/lib/schematics');
const TSCONFIG = resolve(SRC, 'tsconfig.json');
const DST = resolve(DIST_LIB_PATH, 'schematics');

/** JSON assets that must ship next to the compiled JS. */
const ASSETS = [
  ['collection.json', 'collection.json'],
  ['migrations.json', 'migrations.json'],
  ['ng-add/schema.json', 'ng-add/schema.json'],
  ['icon-set/schema.json', 'icon-set/schema.json'],
  ['use/schema.json', 'use/schema.json'],
  ['provider/schema.json', 'provider/schema.json'],
  ['component-style/schema.json', 'component-style/schema.json'],
  ['page/schema.json', 'page/schema.json'],
  ['eject/schema.json', 'eject/schema.json'],
  ['value-input/schema.json', 'value-input/schema.json'],
] as const;

requireBuiltLib('build:schematics');

info(`▸ Compiling schematics with ${TSCONFIG}`);
tsc('tsc -p projects/lib/schematics', TSCONFIG);

for (const [src, dst] of ASSETS) copyInto(resolve(SRC, src), resolve(DST, dst), { label: src });

// The schematics are compiled to CommonJS (the Angular DevKit loads them with
// `require`), but dist/lib/package.json declares `"type": "module"`, so Node
// parsed these .js files as ESM and every schematic died with
// "exports is not defined in ES module scope". A nested manifest scopes just
// this folder back to CJS.
const cjsManifest = resolve(DST, 'package.json');
mkdirSync(dirname(cjsManifest), { recursive: true });
writeFileSync(cjsManifest, `${JSON.stringify({ type: 'commonjs' }, null, 2)}\n`);
info(`✓ Wrote schematics/package.json ({ "type": "commonjs" })`);

// Auto-generated symbol → subpath map for `ng g ngwr:use`.
const symbolMap = buildSymbolMap();
const symbolMapPath = resolve(DST, 'use/symbol-map.json');
mkdirSync(dirname(symbolMapPath), { recursive: true });
writeFileSync(symbolMapPath, `${JSON.stringify(symbolMap, null, 2)}\n`);
info(`✓ Generated use/symbol-map.json (${Object.keys(symbolMap).length} symbols)`);

info('✓ Schematics ready under dist/lib/schematics');
