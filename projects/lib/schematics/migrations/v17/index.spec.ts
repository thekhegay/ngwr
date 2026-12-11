/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { HostTree, type Rule, type SchematicContext, type Tree } from '@angular-devkit/schematics';
import semver from 'semver';
import { describe, expect, it } from 'vitest';

import ngUpdateV15 from '../v15/index';
import ngUpdateV16 from '../v16/index';

import ngUpdateV17 from './index';

/**
 * `ng update ngwr` to v17, which renames the theme tokens that were a second
 * name for something else and the `<wr-result>` input, type, value, class and
 * hook, and reports a declaration of a token whose reads it renamed and a
 * bound `'error'`.
 *
 * Each rename has a neighbour of the same spelling that must stay: a longer
 * token name, `status` on another element, a declaration beside a read. So the
 * cases come in pairs.
 */

interface Run {
  readonly logs: readonly string[];
  readonly read: (path: string) => string;
}

function run(files: Readonly<Record<string, string>>, rules: readonly (() => Rule)[] = [ngUpdateV17]): Run {
  let tree: Tree = new HostTree();
  for (const [path, content] of Object.entries(files)) tree.create(path, content);

  const logs: string[] = [];
  const context = {
    logger: { info: (message: string) => logs.push(message), warn: (message: string) => logs.push(message) },
  } as unknown as SchematicContext;
  for (const rule of rules) tree = (rule() as (target: Tree, ctx: SchematicContext) => Tree)(tree, context);

  const done = tree;
  return { logs, read: (path: string) => done.readText(path) };
}

function rewrite(content: string, path = '/src/app/page.html'): string {
  return run({ [path]: content }).read(path);
}

const said = (logs: readonly string[], fragment: string): boolean => logs.some(line => line.includes(fragment));

const INTENTS = ['primary', 'success', 'warning', 'danger', 'info'] as const;

/** Every token read it renames, written out, so a typo in the rule's table fails here. */
const TOKENS: readonly (readonly [string, string])[] = [
  ['--wr-color-white', '--wr-color-surface'],
  ['--wr-color-text-muted', '--wr-color-on-surface-muted'],
  ['--wr-color-text-faint', '--wr-color-on-surface-muted'],
  ...INTENTS.map(intent => [`--wr-color-${intent}-soft-contrast`, `--wr-color-${intent}-ink`] as const),
  ['--wr-result-error-color', '--wr-result-danger-color'],
];

describe('ng update ngwr to v17', () => {
  it('says nothing to do on a project that uses none of it', () => {
    const { logs } = run({
      '/src/app/app.ts': "import { WrButton } from 'ngwr/button';\nexport const imports = [WrButton];\n",
      '/src/styles.scss': '.card { color: var(--wr-color-on-surface); }\n',
    });

    expect(said(logs, 'nothing to do')).toBe(true);
  });

  describe('the token reads it renames', () => {
    it.each(TOKENS)('moves %s to %s', (from, to) => {
      expect(rewrite(`.card { color: var(${from}); }\n`, '/src/a.scss')).toBe(`.card { color: var(${to}); }\n`);
    });

    it('never matches inside a longer token name, or a token that stayed', () => {
      const source = [
        '.a { color: var(--wr-color-white-contrast); background: var(--my-wr-color-white); }',
        '.b { color: var(--wr-color-text-muted-strong); border-color: var(--wr-color-primary-soft-border); }',
        '.c { color: var(--wr-color-neutral-soft-contrast); background: var(--wr-color-primary-soft); }',
        '.d { color: var(--wr-color-on-surface-muted); fill: var(--wr-color-danger-ink); }',
        '.e { color: var(--wr-result-error-color-x); }',
        '',
      ].join('\n');

      expect(rewrite(source, '/src/a.scss')).toBe(source);
    });

    it('reaches a template, a component file and a plain stylesheet', () => {
      expect(rewrite('<div style="color: var(--wr-color-text-muted)"></div>')).toBe(
        '<div style="color: var(--wr-color-on-surface-muted)"></div>'
      );
      expect(rewrite("el.style.getPropertyValue('--wr-color-white');", '/a.ts')).toBe(
        "el.style.getPropertyValue('--wr-color-surface');"
      );
      expect(rewrite('a { color: var(--wr-color-info-soft-contrast, navy); }', '/a.css')).toBe(
        'a { color: var(--wr-color-info-ink, navy); }'
      );
      expect(rewrite('a\n  color: var(--wr-color-text-faint)\n', '/a.sass')).toBe(
        'a\n  color: var(--wr-color-on-surface-muted)\n'
      );
    });

    it('skips node_modules and dist, and a file kind it does not read', () => {
      const source = '.a { color: var(--wr-color-white); }\n';
      const { read } = run({
        '/node_modules/x/a.scss': source,
        '/dist/a.css': source,
        '/src/tokens.json': source,
        '/src/notes.md': source,
      });

      for (const path of ['/node_modules/x/a.scss', '/dist/a.css', '/src/tokens.json', '/src/notes.md']) {
        expect(read(path), path).toBe(source);
      }
    });
  });

  describe('a declaration', () => {
    it.each([
      [':root { --wr-color-white: #fafafa; }', ':root { --wr-color-surface: #fafafa; }', '/src/styles.scss'],
      [
        '<div [style.--wr-color-white]="paper" style="--wr-color-white: #fff">x</div>',
        '<div [style.--wr-color-surface]="paper" style="--wr-color-surface: #fff">x</div>',
        '/a.html',
      ],
      [
        "root.style.setProperty('--wr-color-white', paper);",
        "root.style.setProperty('--wr-color-surface', paper);",
        '/a.ts',
      ],
      [
        '.wr-result { --wr-result-error-color: crimson; }',
        '.wr-result { --wr-result-danger-color: crimson; }',
        '/src/styles.scss',
      ],
    ])('is renamed where the new name is set to the same end: %s', (before, after, path) => {
      const { read, logs } = run({ [path]: before });

      expect(read(path)).toBe(after);
      expect(said(logs, 'a declaration')).toBe(false);
    });

    it.each([
      ['a rule', '/src/styles.scss', ':root { --wr-color-text-muted: #888; }'],
      ['the faint one', '/src/styles.css', ':root { --wr-color-text-faint: #aaa; }'],
      ['a soft-contrast', '/src/styles.scss', '.brand { --wr-color-primary-soft-contrast: navy; }'],
      ['a template style binding', '/a.html', '<div [style.--wr-color-text-muted]="gray">x</div>'],
      ['an inline style', '/a.html', '<div style="--wr-color-danger-soft-contrast: #600">x</div>'],
      ['a host binding', '/a.ts', "host: { '[style.--wr-color-text-faint]': 'faint' },"],
      ['setProperty()', '/a.ts', "root.style.setProperty('--wr-color-text-muted', '#888');"],
      ['setProperty with a space', '/a.ts', "root.style.setProperty ('--wr-color-text-muted', '#888');"],
      ['Renderer2 setStyle()', '/a.ts', 'this.r.setStyle(el, `--wr-color-info-soft-contrast`, v, 2);'],
      ['a style object', '/a.ts', "export const vars = { '--wr-color-text-muted': '#888' };"],
    ])('of a token whose reads moved is listed, not renamed: %s', (_what, path, source) => {
      const { read, logs } = run({ [path]: source });

      expect(read(path)).toBe(source);
      expect(said(logs, 'a declaration of a removed colour token in 1 file(s)')).toBe(true);
      expect(said(logs, `${path}:1`)).toBe(true);
    });

    it('leaves a read beside it renamed, and names the line as the rewrite left it', () => {
      const { read, logs } = run({
        '/src/styles.scss': [
          '.note {',
          '  color: var(--wr-color-text-muted);',
          '  --wr-color-text-muted: #888;',
          '}',
          '',
        ].join('\n'),
      });

      expect(read('/src/styles.scss')).toBe(
        ['.note {', '  color: var(--wr-color-on-surface-muted);', '  --wr-color-text-muted: #888;', '}', ''].join('\n')
      );
      expect(said(logs, '/src/styles.scss:3')).toBe(true);
    });
  });

  describe('the <wr-result> input', () => {
    it.each([
      ['<wr-result status="success" title="Done" />', '<wr-result type="success" title="Done" />'],
      ['<wr-result title="Failed" status="error" />', '<wr-result title="Failed" type="danger" />'],
      ["<wr-result status='error'></wr-result>", "<wr-result type='danger'></wr-result>"],
      ['<wr-result status = "error" />', '<wr-result type = "danger" />'],
      ['<wr-result [status]="state()" title="x" />', '<wr-result [type]="state()" title="x" />'],
      [
        '<wr-result [hidden]="n > 0" [title]="\'a "b"\'"\n  status="empty"></wr-result>',
        '<wr-result [hidden]="n > 0" [title]="\'a "b"\'"\n  type="empty"></wr-result>',
      ],
      [
        '<wr-result status="warning" /><wr-result status="error" />',
        '<wr-result type="warning" /><wr-result type="danger" />',
      ],
    ])('in a template: %s', (before, after) => {
      expect(rewrite(`${before}\n`)).toBe(`${after}\n`);
    });

    it('leaves status on any other element, and a value that only reads the name', () => {
      const before = `<wr-load-state [status]="status()" />
<wr-step status="error" title="Pay" />
<wr-result-404 status="error" />
<app-order status="error" [status]="s" />
<wr-result [title]="status" [description]="'status: error'" />
<wr-result /> <span>status="error"</span>
`;

      expect(rewrite(before)).toBe(before);
    });

    it('leaves the value of a binding and lists the one that names error', () => {
      const before = `<wr-result [status]="failed() ? 'error' : 'success'" />
<wr-result [status]="state()" />
<wr-result
  title="x"
  [status]='"error"'
/>
`;
      const { read, logs } = run({ '/src/app/page.html': before });

      expect(read('/src/app/page.html')).toBe(before.replaceAll('[status]', '[type]'));
      expect(said(logs, "a bound `type` on <wr-result> that names `'error'` in 1 file(s)")).toBe(true);
      expect(said(logs, '/src/app/page.html:1, 5')).toBe(true);
      expect(said(logs, 'a bound `status` on <wr-result> renamed to `type` in 1 file(s)')).toBe(true);
      expect(said(logs, '/src/app/page.html:2')).toBe(true);
    });

    it('lists a renamed binding whose value it cannot see, once', () => {
      const files = {
        '/src/app/order.ts': `const STATUS = { placed: 'success', failed: 'error' } as const;

@Component({
  template: \`<wr-result
    [status]="view.status"
  />
  <wr-result [status]="'success'" />\`,
})
export class Order {}
`,
      };
      const first = run(files);
      const second = run({ '/src/app/order.ts': first.read('/src/app/order.ts') });

      expect(first.read('/src/app/order.ts')).toBe(files['/src/app/order.ts'].replaceAll('[status]', '[type]'));
      expect(said(first.logs, 'a bound `status` on <wr-result> renamed to `type` in 1 file(s)')).toBe(true);
      expect(said(first.logs, '/src/app/order.ts:5')).toBe(true);
      expect(said(second.logs, 'a bound `status`')).toBe(false);
    });

    it('lists a renamed binding in an escaped inline template and an unquoted one', () => {
      const { logs } = run({
        '/src/app/a.ts': `export const A = { template: "<wr-result [status]=\\"view.status\\" />" };
export const B = { template: '<wr-result [status]="\\'success\\'" />' };
`,
        '/src/app/b.html': '<wr-result [status]=view.status />\n',
      });

      expect(said(logs, 'a bound `status` on <wr-result> renamed to `type` in 2 file(s)')).toBe(true);
      expect(said(logs, '/src/app/a.ts:1')).toBe(true);
      expect(said(logs, '/src/app/a.ts:1, 2')).toBe(false);
      expect(said(logs, '/src/app/b.html:1')).toBe(true);
    });

    it('lists an escaped error in an inline template as a bound error', () => {
      const { logs } = run({
        '/src/app/a.ts': `export const A = { template: '<wr-result [status]="\\'error\\'" />' };
export const B = { template: "<wr-result [status]=\\"ok ? 'success' : 'error'\\" />" };
export const C = { template: "<wr-result [status]='\\"error\\"' />" };
`,
      });

      expect(said(logs, "a bound `type` on <wr-result> that names `'error'` in 1 file(s)")).toBe(true);
      expect(said(logs, '/src/app/a.ts:1, 2, 3')).toBe(true);
      expect(said(logs, 'a bound `status`')).toBe(false);
    });

    it('rewrites an inline template, the type and the class in a component file', () => {
      const after = rewrite(
        `import { Component } from '@angular/core';
import { WrResult, type WrResultStatus } from 'ngwr/result';

@Component({
  selector: 'app-outcome',
  imports: [WrResult],
  template: \`
    <wr-result [status]="status" title="Outcome" />
    <wr-result status="error" title="Failed" />
    <wr-load-state [status]="load()" />
  \`,
})
export class Outcome {
  protected status: WrResultStatus = 'success';
  protected readonly failed = '.wr-result--error';
}
`,
        '/src/app/outcome.ts'
      );

      expect(after).toContain("import { WrResult, type WrResultType } from 'ngwr/result';");
      expect(after).toContain('<wr-result [type]="status" title="Outcome" />');
      expect(after).toContain('<wr-result type="danger" title="Failed" />');
      expect(after).toContain('<wr-load-state [status]="load()" />');
      expect(after).toContain("protected status: WrResultType = 'success';");
      expect(after).toContain("protected readonly failed = '.wr-result--danger';");
    });

    it('rewrites a static error value in an escaped double-quoted template', () => {
      const after = rewrite(`@Component({ template: "<wr-result status=\\"error\\" />" })\n`, '/src/app/a.ts');

      expect(after).toBe(`@Component({ template: "<wr-result type=\\"danger\\" />" })\n`);
    });

    it('moves the class and the hook in a stylesheet, and no longer name', () => {
      expect(
        rewrite(
          '.wr-result--error .wr-result__icon { color: var(--wr-result-error-color); }\n.wr-result--error-x {}\n',
          '/src/a.scss'
        )
      ).toBe('.wr-result--danger .wr-result__icon { color: var(--wr-result-danger-color); }\n.wr-result--error-x {}\n');
    });

    it('leaves the status types and classes of other components', () => {
      const before = `import type { WrLoadStateStatus } from 'ngwr/load-state';
export const s: WrLoadStateStatus = 'error';
export const cls = ['wr-load-state--error', 'wr-step--error', 'MyWrResultStatus'];
`;

      expect(rewrite(before, '/src/app/a.ts')).toBe(before);
    });

    it('stays quick on a tag crowded with quotes', () => {
      const crowded = `<wr-result ${'[a]="\'x\'" '.repeat(400)}>\n`.repeat(20);
      const started = performance.now();

      expect(rewrite(crowded)).toBe(crowded);
      expect(performance.now() - started).toBeLessThan(2000);
    });
  });

  describe('what it says', () => {
    it('names the families it rewrote, and only those', () => {
      const tokens = run({ '/src/a.scss': '.a { color: var(--wr-color-white); }' });
      const result = run({ '/src/a.html': '<wr-result status="info" />' });

      expect(said(tokens.logs, 'rewrote 1 file(s): the colour tokens')).toBe(true);
      expect(said(tokens.logs, '<wr-result>')).toBe(false);
      expect(said(result.logs, 'rewrote 1 file(s): <wr-result> from `status` to `type`')).toBe(true);
      expect(said(result.logs, 'the colour tokens')).toBe(false);
    });
  });

  describe('the removals it reports and leaves alone', () => {
    it('lists the removed file upload keys of a TypeScript catalog by line', () => {
      const catalog = [
        'export const ru = {',
        '  fileUpload: {',
        "    browse: 'Выбрать',",
        "    size: '{{value}} {{unit}}',",
        "    unitByte: 'Б',",
        "    'unitKb': 'КБ',",
        '    // unitMb: left out',
        "    status: 'unitGb: {{name}}',",
        '  },',
        '};',
        '',
      ].join('\n');
      const { logs, read } = run({ '/src/i18n/ru.ts': catalog });

      expect(said(logs, 'a removed file upload catalog key in 1 file(s)')).toBe(true);
      expect(logs.filter(line => line.startsWith('  /'))).toEqual(['  /src/i18n/ru.ts:4, 5, 6']);
      expect(read('/src/i18n/ru.ts')).toBe(catalog);
      expect(said(logs, 'nothing to do')).toBe(false);
    });

    it('lists them in a JSON catalog, and a quoted read in a template', () => {
      const json =
        '{\n  "fileUpload": {\n    "browse": "Browse",\n    "unitTb": "TB",\n    "size": "{{value}}"\n  }\n}\n';
      const { logs, read } = run({
        '/public/i18n/en.json': json,
        '/src/app/a.html': "<p>\n  {{ 'fileUpload.unitMb' | wrT }}\n</p>\n",
      });

      expect(said(logs, 'a removed file upload catalog key in 2 file(s)')).toBe(true);
      expect(logs).toContain('  /public/i18n/en.json:4, 5');
      expect(logs).toContain('  /src/app/a.html:2');
      expect(read('/public/i18n/en.json')).toBe(json);
    });

    it('lists a key past a nested template literal, and an escaped quoted read in an inline template', () => {
      const catalog = [
        'export const en = {',
        '  fileUpload: {',
        // eslint-disable-next-line no-template-curly-in-string -- the source under test IS a template literal
        '    browse: `Choose ${String(`}`)}`,',
        "    size: '{{value}}',",
        '  },',
        '};',
        '',
      ].join('\n');
      const component = "@Component({ template: '<p>{{ \\'fileUpload.size\\' | wrT }}</p>' })\nexport class A {}\n";
      const { logs } = run({ '/src/i18n/en.ts': catalog, '/src/app/a.ts': component });

      expect(logs).toContain('  /src/i18n/en.ts:4');
      expect(logs).toContain('  /src/app/a.ts:1');
    });

    it('lists a computed literal key and a key under an angle-bracket assertion', () => {
      const catalog = [
        "export const a = { fileUpload: { ['unitKb']: 'KB' } };",
        "export const b = { ['fileUpload']: { size: '{{value}}' } };",
        "export const c = { fileUpload: <Record<string, string>>{ unitMb: 'MB' } };",
        '',
      ].join('\n');
      const { logs } = run({ '/src/i18n/en.ts': catalog });

      expect(logs).toContain('  /src/i18n/en.ts:1, 2, 3');
    });

    it('leaves a fileUpload object in a comment', () => {
      const { logs } = run({ '/src/app/a.ts': "// fileUpload: { size: 'old' }\nexport const a = 1;\n" });

      expect(said(logs, 'nothing to do')).toBe(true);
    });

    it('leaves a size that is not a file upload key', () => {
      const { logs } = run({
        '/src/app/a.ts': [
          "export const config = { size: 'md', fileUpload: { errors: { size: 'Too big' }, browse: 'x' } };",
          'export const bytes = this.fileUpload.size;',
          "export const key = 'fileUpload.sizeLimit';",
          '',
        ].join('\n'),
        '/package.json': '{ "size": 1, "unitKb": 2 }\n',
      });

      expect(said(logs, 'nothing to do')).toBe(true);
    });

    it('lists --wr-splitter-handle-border, set or read, and no longer hook', () => {
      const sheet = [
        '.pane { --wr-splitter-handle-border: 1px solid red; }',
        '.grip { --wr-splitter-handle-border-x: 0; --wr-splitter-handle-bg: red; }',
        '.own { border: var(--wr-splitter-handle-border); }',
        '',
      ].join('\n');
      const { logs, read } = run({ '/src/styles.scss': sheet });

      expect(said(logs, '`--wr-splitter-handle-border` in 1 file(s)')).toBe(true);
      expect(logs).toContain('  /src/styles.scss:1, 3');
      expect(read('/src/styles.scss')).toBe(sheet);
    });
  });

  describe('running it twice', () => {
    const files = {
      '/src/styles.scss': `:root { --wr-color-white: #fafafa; --wr-color-text-faint: #aaa; }
.card { background: var(--wr-color-white); color: var(--wr-color-success-soft-contrast); }
.wr-result--error { --wr-result-error-color: var(--wr-color-text-muted); }
`,
      '/src/app/page.html': `<wr-result status="error" />
<wr-result [status]="ok ? 'success' : 'error'" />
`,
      '/src/app/page.ts': "import type { WrResultStatus } from 'ngwr/result';\nexport type S = WrResultStatus;\n",
    };

    it('changes nothing the second time and repeats the reports', () => {
      const first = run(files);
      const once = Object.fromEntries(Object.keys(files).map(path => [path, first.read(path)]));
      const second = run(once);

      for (const path of Object.keys(files)) {
        expect(once[path], path).not.toBe(files[path as keyof typeof files]);
        expect(second.read(path), path).toBe(once[path]);
      }
      expect(said(second.logs, 'rewrote')).toBe(false);
      expect(said(second.logs, 'a declaration of a removed colour token in 1 file(s)')).toBe(true);
      expect(said(second.logs, 'a bound `type` on <wr-result>')).toBe(true);
    });

    it('leaves a tree already on v17 byte for byte', () => {
      const tree = {
        '/src/styles.scss': `:root { --wr-color-surface: #fafafa; }
.card { color: var(--wr-color-on-surface-muted); fill: var(--wr-color-primary-ink); }
.wr-result--danger { --wr-result-danger-color: crimson; }
`,
        '/src/app/page.html': '<wr-result type="danger" [title]="status" />\n<wr-load-state [status]="s()" />\n',
        '/src/app/page.ts': "import type { WrResultType } from 'ngwr/result';\nexport type S = WrResultType;\n",
      };
      const { read, logs } = run(tree);

      for (const [path, before] of Object.entries(tree)) expect(read(path), path).toBe(before);
      expect(said(logs, 'nothing to do')).toBe(true);
    });
  });

  describe('after the earlier migrations, as one ng update runs them', () => {
    it('lands what migration-v15 writes for a white channel list on the surface', () => {
      const { read } = run(
        {
          '/src/styles.scss': `.veil { background: rgba(var(--wr-color-white-rgb), 0.6); }
.sheet { background: rgb(var(--wr-color-white-rgb)); color: var(--wr-color-muted-text); }
`,
          '/src/app/page.html': '<p style="color: rgba(var(--wr-color-white-rgb), .5)">x</p>\n',
        },
        [ngUpdateV15, ngUpdateV16, ngUpdateV17]
      );

      expect(read('/src/styles.scss'))
        .toBe(`.veil { background: color-mix(in srgb, var(--wr-color-surface) 60%, transparent); }
.sheet { background: var(--wr-color-surface); color: var(--wr-color-on-surface-muted); }
`);
      expect(read('/src/app/page.html')).toBe(
        '<p style="color: color-mix(in srgb, var(--wr-color-surface) 50%, transparent)">x</p>\n'
      );
    });
  });

  describe('where it sits in ng update', () => {
    const manifest = JSON.parse(
      readFileSync(join(process.cwd(), 'projects/lib/schematics/migrations.json'), 'utf8')
    ) as {
      schematics: Record<string, { version: string; description: string; factory: string }>;
    };
    const entry = manifest.schematics['migration-v17'];

    /** The range `ng update` builds: see the same helper in `migration-v15`'s spec. */
    const runs = (version: string, from: string, to: string): boolean =>
      semver.satisfies(
        version,
        new semver.Range(`>${semver.prerelease(from) ? `${from.split('-')[0]}-0` : from} <=${to.split('-')[0]}`),
        { includePrerelease: true }
      );

    it('is registered with the factory it ships', () => {
      expect(entry.factory).toBe('./migrations/v17/index#default');
      expect(entry.version).toBe('17.0.0');
    });

    it.each([
      ['16.10.0', '17.0.0', true],
      ['16.10.0', '17.0.0-rc.0', true],
      ['14.11.0', '17.1.0', true],
      ['17.0.0-rc.0', '17.0.0-rc.1', true],
      ['17.0.0-rc.1', '17.0.0', true],
      ['17.0.0', '17.1.0', false],
      ['16.9.0', '16.10.0', false],
    ])('runs from %s to %s: %s', (from, to, expected) => {
      expect(runs(entry.version, from, to)).toBe(expected);
    });

    it('says in ng update what it rewrites and what it reports', () => {
      for (const named of [
        '--wr-color-white',
        '--wr-color-surface',
        '--wr-color-text-muted',
        '--wr-color-text-faint',
        '--wr-color-on-surface-muted',
        '-soft-contrast',
        '-ink',
        '<wr-result>',
        'WrResultType',
        'wr-result--danger',
        '--wr-result-danger-color',
        '<wr-load-state>',
        'fileUpload',
        '.html',
        '.scss',
      ]) {
        expect(entry.description, named).toContain(named);
      }
    });
  });
});
