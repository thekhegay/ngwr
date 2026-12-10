/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { Rule, SchematicContext, Tree } from '@angular-devkit/schematics';

/**
 * v16 to v17 migration. v17 dropped the theme tokens that were a second name
 * for something else, and gave `<wr-result>` the `type` input the alert and the
 * toast have. Each is a rename: the new name means what the old one meant in
 * the same place.
 *
 * **It REWRITES**, in TypeScript, templates and stylesheets:
 *
 * - `--wr-color-white` to `--wr-color-surface`, read or declared. The surface
 *   role was `var(--wr-color-white)` and nothing else in the library read the
 *   token, so setting it was setting the surface. This also lands what
 *   `migration-v15` writes for a `--wr-color-white-rgb` read;
 * - the READS of `--wr-color-text-muted` and `--wr-color-text-faint`, to
 *   `--wr-color-on-surface-muted`, and of `--wr-color-<intent>-soft-contrast`,
 *   to `--wr-color-<intent>-ink`;
 * - `--wr-result-error-color` to `--wr-result-danger-color`, and the class
 *   `wr-result--error` to `wr-result--danger`.
 *
 * In templates, inline ones included, on `<wr-result>` alone: `status` to
 * `type`, as an attribute and as a `[binding]`, and a static `status="error"`
 * to `type="danger"`. `status` on `<wr-load-state>`, on a step and on anything
 * else stays. In TypeScript, `WrResultStatus` to `WrResultType`.
 *
 * **It REPORTS**, naming each file and line and changing nothing:
 *
 * - a DECLARATION of `--wr-color-text-muted`, `--wr-color-text-faint` or a
 *   `-soft-contrast`. Nothing in the library read those, so the value reached
 *   the app's own rules alone; set on the successor it would restyle every
 *   muted text or every intent ink in the library;
 * - a bound `type` on `<wr-result>` whose expression holds `'error'`. An
 *   expression is the app's to edit, and the template type check names it too;
 * - a bound `status` on `<wr-result>` it renames whose expression is neither a
 *   string nor names `'error'`: the value may be `'error'` in a field, an
 *   object or a type the template reads, out of reach of a template rule. Only
 *   the run that renames it reports it;
 * - the catalog keys `fileUpload.size` and `fileUpload.unit*`, as a key of a
 *   `fileUpload` object in TypeScript or JSON and as a quoted `wrT` read. No
 *   key replaces them, so there is nothing to rename them to;
 * - `--wr-splitter-handle-border`, set or read: the grip has no border now.
 *
 * The declaring positions are `migration-v15`'s, and the rename and the report
 * share them, so a name the rename skips is always listed.
 *
 * **Registered as `17.0.0`**, which `ng update` also runs for a release
 * candidate and re-runs between candidates (see `migration-v15`), so every rule
 * is idempotent: no rule writes a name another one reads.
 */

const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git', '.cache', '.angular', 'coverage', '.next', '.nuxt']);

interface Transform {
  readonly pattern: RegExp;
  readonly replacement: string;
}

interface Hit {
  readonly path: string;
  readonly lines: readonly number[];
}

/** The quote-safe run inside an open tag, as `migration-v15` carries it and for its reasons. */
const IN_TAG = String.raw`(?:"[^"]*"|'[^']*'|[^>"'])*?`;

/** `(?![-\w])`, not `\b`: `<wr-result` is a prefix of `<wr-result-404`. */
const RESULT_TAG = String.raw`<wr-result(?![-\w])`;

const INTENTS = String.raw`(?:primary|success|warning|danger|info)`;

/** Where a custom property is set, as what comes right before the name. See `migration-v15`. */
const DECLARING_CALL = String.raw`\bstyle\.|(?:setProperty|removeProperty)\s*\(\s*['"\x60]|(?:setStyle|removeStyle)\s*\([^,()]*,\s*['"\x60]`;

/** Where a custom property is set, as what comes right after the name. See `migration-v15`. */
const DECLARING_KEY = String.raw`['"]?\s*:`;

/** READS only: the same name in a declaring position is reported. */
const read = (name: string, replacement: string): Transform => ({
  pattern: new RegExp(String.raw`(?<![\w-])(?<!${DECLARING_CALL})${name}(?![\w-])(?!${DECLARING_KEY})`, 'g'),
  replacement,
});

const anywhere = (name: string, replacement: string): Transform => ({
  pattern: new RegExp(String.raw`(?<![\w-])${name}(?![\w-])`, 'g'),
  replacement,
});

const TOKEN_RENAMES: readonly Transform[] = [
  anywhere('--wr-color-white', '--wr-color-surface'),
  read('--wr-color-text-(?:muted|faint)', '--wr-color-on-surface-muted'),
  read(`--wr-color-(${INTENTS})-soft-contrast`, '--wr-color-$1-ink'),
];

const DROPPED = String.raw`--wr-color-(?:text-(?:muted|faint)|${INTENTS}-soft-contrast)`;

/** Every declaring position {@link TOKEN_RENAMES} leaves alone. */
const DROPPED_DECLARATION = new RegExp(
  String.raw`(?<![\w-])${DROPPED}(?=${DECLARING_KEY})|(?<=${DECLARING_CALL})${DROPPED}(?![\w-])`,
  'g'
);

/** The hook and the class of the renamed value: public API, and unambiguous anywhere. */
const RESULT_NAMES: readonly Transform[] = [
  anywhere('--wr-result-error-color', '--wr-result-danger-color'),
  anywhere('wr-result--error', 'wr-result--danger'),
];

/** The value first: once the attribute is `type`, nothing says the value was a result's. */
const RESULT_MARKUP: readonly Transform[] = [
  {
    pattern: new RegExp(String.raw`(${RESULT_TAG}${IN_TAG}\s)status(\s*=\s*)(\\?)(["'])error\3\4`, 'g'),
    replacement: '$1type$2$3$4danger$3$4',
  },
  {
    pattern: new RegExp(String.raw`(${RESULT_TAG}${IN_TAG}\s\[?)status(?![-\w])`, 'g'),
    replacement: '$1type',
  },
];

const RESULT_TYPE: Transform = { pattern: /\bWrResultStatus\b/g, replacement: 'WrResultType' };

/** A bound `type` on `<wr-result>` whose expression still names the old value, escaped quotes included. */
const BOUND_ERROR = new RegExp(
  String.raw`${RESULT_TAG}${IN_TAG}\s(\[type\]\s*=\s*(?:\\?"[^"]*\\?'error\\?'[^"]*\\?"|\\?'[^']*\\?"error\\?"[^']*\\?'))`,
  'g'
);

/**
 * A bound `status` on `<wr-result>`, its expression in group 4 when quoted, escaped quotes of an inline
 * template included, and in group 5 when not.
 */
const BOUND_STATUS = new RegExp(
  String.raw`${RESULT_TAG}${IN_TAG}\s(\[status\]\s*=\s*(?:(\\?)(["'])((?:(?!\2\3)[\s\S])*)\2\3|([^\s"'>/]+)))`,
  'g'
);

/** An expression whose value is in sight: one string, or one that names `'error'` ({@link BOUND_ERROR}). */
const VALUE_IN_SIGHT = /^\s*(["'])[^"']*\1\s*$|(["'])error\2/;

const SPLITTER_BORDER = /(?<![\w-])--wr-splitter-handle-border(?![\w-])/g;

const UPLOAD_KEY = String.raw`(?:size|unit(?:Byte|Kb|Mb|Gb|Tb))`;

/** A quoted key path, which is how `wrT` and `WrI18n.t()` take one. */
const UPLOAD_READ = new RegExp(String.raw`(?<=['"\x60])fileUpload\.${UPLOAD_KEY}(?=['"\x60])`, 'g');

const UPLOAD_BLOCK = /(?<![\w$.])['"]?fileUpload['"]?\s*:\s*\{/g;

const UPLOAD_ENTRY = new RegExp(String.raw`(?:(['"])${UPLOAD_KEY}\1|${UPLOAD_KEY})\s*:`, 'y');

/**
 * Where a removed key sits as a direct key of a `fileUpload` object. Direct only: `size` is too common a
 * word to report one level further down.
 */
function uploadKeys(text: string): number[] {
  const offsets: number[] = [];
  for (const block of text.matchAll(UPLOAD_BLOCK)) {
    let depth = 0;
    for (let i = block.index + block[0].length - 1; i < text.length; i++) {
      const char = text[i];
      if (char === '{' || char === '[' || char === '(') {
        depth += 1;
      } else if (char === '}' || char === ']' || char === ')') {
        depth -= 1;
        if (depth === 0) break;
      } else if (char === '/' && text[i + 1] === '/') {
        i = text.indexOf('\n', i);
        if (i === -1) break;
      } else if (char === '/' && text[i + 1] === '*') {
        i = text.indexOf('*/', i + 2);
        if (i === -1) break;
        i += 1;
      } else if (depth === 1 && /[\w$'"]/.test(char) && !/[\w$.'"\\-]/.test(text[i - 1])) {
        UPLOAD_ENTRY.lastIndex = i;
        if (UPLOAD_ENTRY.test(text)) offsets.push(i);
        // A key or a string value: either way its inside is not a key.
        if (char === '"' || char === "'") i = endOfString(text, i);
      } else if (char === '"' || char === "'" || char === '`') {
        i = endOfString(text, i);
      }
    }
  }
  return offsets;
}

/** The index of the quote closing the one at `open`, or of the last character when it never closes. */
function endOfString(text: string, open: number): number {
  let i = open + 1;
  for (; i < text.length && text[i] !== text[open]; i++) {
    if (text[i] === '\\') i += 1;
  }
  return i;
}

const FAMILY = {
  tokens:
    'the colour tokens, from --wr-color-white to --wr-color-surface, from --wr-color-text-muted and ' +
    '--wr-color-text-faint to --wr-color-on-surface-muted, from --wr-color-<intent>-soft-contrast to ' +
    '--wr-color-<intent>-ink',
  result:
    '<wr-result> from `status` to `type` and from `error` to `danger`, from WrResultStatus to WrResultType, ' +
    'the wr-result--danger class and the --wr-result-danger-color hook',
} as const;

function apply(content: string, transforms: readonly Transform[]): string {
  let next = content;
  for (const { pattern, replacement } of transforms) next = next.replace(pattern, replacement);
  return next;
}

/** The 1-based lines those offsets fall on, ascending, each once. */
function linesOf(text: string, offsets: readonly number[]): number[] {
  const lines = new Set<number>();
  for (const offset of offsets) {
    let line = 1;
    for (let i = text.indexOf('\n'); i >= 0 && i < offset; i = text.indexOf('\n', i + 1)) line += 1;
    lines.add(line);
  }
  return [...lines].sort((a, b) => a - b);
}

function ngUpdateV17(): Rule {
  return (tree: Tree, context: SchematicContext) => {
    const declared: Hit[] = [];
    const bound: Hit[] = [];
    const renamed: Hit[] = [];
    const upload: Hit[] = [];
    const splitter: Hit[] = [];
    const families = new Set<string>();
    let rewritten = 0;

    visit(tree, '/', path => {
      const lower = path.toLowerCase();
      const code = lower.endsWith('.ts');
      const markup = code || lower.endsWith('.html');
      // A catalog served over HTTP is a JSON file, read for the report alone.
      if (lower.endsWith('.json')) {
        const text = tree.readText(path);
        const offsets = uploadKeys(text);
        if (offsets.length > 0) upload.push({ path, lines: linesOf(text, offsets) });
        return;
      }
      if (!markup && !/\.(?:scss|sass|css)$/.test(lower)) return;

      const before = tree.readText(path);
      let after = before;
      const step = (family: string, transforms: readonly Transform[]): void => {
        const next = apply(after, transforms);
        if (next !== after) families.add(family);
        after = next;
      };

      step(FAMILY.tokens, TOKEN_RENAMES);
      step(FAMILY.result, RESULT_NAMES);
      // An inline template is markup inside a .ts file, so the same rules read both.
      if (markup) step(FAMILY.result, RESULT_MARKUP);
      if (code) step(FAMILY.result, [RESULT_TYPE]);

      if (after !== before) {
        tree.overwrite(path, after);
        rewritten += 1;
      }

      // No rule adds or drops a line, so an offset in `before` lands on the same line as in `after`.
      const record = (into: Hit[], offsets: readonly number[], text = after): void => {
        if (offsets.length > 0) into.push({ path, lines: linesOf(text, offsets) });
      };
      record(
        declared,
        [...after.matchAll(DROPPED_DECLARATION)].map(match => match.index)
      );
      record(
        splitter,
        [...after.matchAll(SPLITTER_BORDER)].map(match => match.index)
      );
      if (markup) {
        record(upload, [
          ...(code ? uploadKeys(after) : []),
          ...[...after.matchAll(UPLOAD_READ)].map(match => match.index),
        ]);
        record(
          bound,
          [...after.matchAll(BOUND_ERROR)].map(match => match.index + match[0].length - match[1].length)
        );
        record(
          renamed,
          [...before.matchAll(BOUND_STATUS)]
            .filter(match => !VALUE_IN_SIGHT.test((match[4] ?? match[5]).replaceAll(/\\(["'])/g, '$1')))
            .map(match => match.index + match[0].length - match[1].length),
          before
        );
      }
    });

    if (rewritten > 0) {
      const fired = Object.values(FAMILY).filter(family => families.has(family));
      context.logger.info(`ngwr v17 migration: rewrote ${rewritten} file(s): ${fired.join('; ')}.`);
      context.logger.info('Verify the result with `git diff`: a few edge cases may need manual touch-up.');
    }

    let reported = 0;
    const warn = (lead: string, body: string, hits: readonly Hit[]): void => {
      if (hits.length === 0) return;
      reported += 1;
      context.logger.warn(`ngwr v17: ${lead} in ${hits.length} file(s). ${body}`);
      for (const { path, lines } of hits) context.logger.warn(`  ${path}:${lines.join(', ')}`);
    };

    warn(
      'a declaration of a removed colour token',
      '`--wr-color-text-muted`, `--wr-color-text-faint` and `--wr-color-<intent>-soft-contrast` are gone, and ' +
        'the reads were renamed to `--wr-color-on-surface-muted` and `--wr-color-<intent>-ink`, so this value ' +
        'reaches nothing now. Not renamed, because set on the successor it would restyle every muted text or every ' +
        'intent ink in the library: move it there if that is what you want, or to a token of your own.',
      declared
    );
    warn(
      "a bound `type` on <wr-result> that names `'error'`",
      'The value is `\'danger\'` now. A static `status="error"` was rewritten; an expression is yours to edit, and ' +
        'the template type check stops the build on it.',
      bound
    );
    warn(
      'a bound `status` on <wr-result> renamed to `type`',
      "Its expression was left as it is. Where the value can still be `'error'`, in a field, an object or a type " +
        "the template reads, make it `'danger'`: the template type check stops the build on it.",
      renamed
    );
    warn(
      'a removed file upload catalog key',
      '`fileUpload.size`, `fileUpload.unitByte`, `unitKb`, `unitMb`, `unitGb` and `unitTb` are gone: the file ' +
        'upload prints sizes as `wrBytes` does, and nothing reads them. Delete them from your catalogs; no key ' +
        'replaces them. A `fileUpload` object that is not an ngwr catalog is listed too: leave that one.',
      upload
    );
    warn(
      '`--wr-splitter-handle-border`',
      'The hook is gone: the splitter draws the handle `wrResizable` draws, and its grip has no border, so this ' +
        'reaches nothing now. Delete it; `--wr-splitter-divider-*` and the other `--wr-splitter-handle-*` hooks ' +
        'size and colour the handle.',
      splitter
    );

    if (rewritten === 0 && reported === 0) {
      context.logger.info('ngwr v17 migration: nothing to do, no affected usage found.');
    }

    return tree;
  };
}

function visit(tree: Tree, path: string, visitor: (filePath: string) => void): void {
  const dir = tree.getDir(path);
  for (const file of dir.subfiles) visitor(`${path === '/' ? '' : path}/${file}`);
  for (const sub of dir.subdirs) {
    if (IGNORE_DIRS.has(sub)) continue;
    visit(tree, `${path === '/' ? '' : path}/${sub}`, visitor);
  }
}

export default ngUpdateV17;
