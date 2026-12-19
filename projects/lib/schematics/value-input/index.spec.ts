/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { HostTree, type SchematicContext, type Tree } from '@angular-devkit/schematics';
import { describe, expect, it } from 'vitest';

import valueInput, { rewriteValueInput } from './index';
import type { Schema } from './schema';

interface Run {
  readonly tree: Tree;
  readonly info: string[];
  readonly warn: string[];
}

function run(files: Readonly<Record<string, string>>, options: Schema = {}): Run {
  const tree = new HostTree();
  for (const [path, content] of Object.entries(files)) tree.create(path, content);

  const info: string[] = [];
  const warn: string[] = [];
  const context = {
    logger: { info: (m: string) => info.push(m), warn: (m: string) => warn.push(m) },
  } as unknown as SchematicContext;
  (valueInput(options) as (target: Tree, ctx: SchematicContext) => Tree)(tree, context);

  return { tree, info, warn };
}

const read = (tree: Tree, path: string): string => tree.readText(path);

describe('ng g ngwr:value-input', () => {
  it('rewrites the plain, index and object shapes', () => {
    const tree = run({
      '/src/a.html': [
        '<input wrInput (input)="setName($any($event.target).value)" />',
        '<input wrInput (input)="setAt(i, $any( $event.target ).value)" />',
        '<input wrInput (input)="patch({ amount: $any($event.target).value })" />',
      ].join('\n'),
    }).tree;

    expect(read(tree, '/src/a.html')).toBe(
      [
        '<input wrInput (valueInput)="setName($event)" />',
        '<input wrInput (valueInput)="setAt(i, $event)" />',
        '<input wrInput (valueInput)="patch({ amount: $event })" />',
      ].join('\n')
    );
  });

  it('handles single quotes, attributes after the binding and a > in another binding', () => {
    const { text, rewritten } = rewriteValueInput(
      `<input [disabled]="n > 0" (input)='go($any($event.target).value)' wrInput placeholder="x" />`
    );

    expect(text).toBe(`<input [disabled]="n > 0" (valueInput)='go($event)' wrInput placeholder="x" />`);
    expect(rewritten).toBe(1);
  });

  it('leaves a handler alone when $event is used elsewhere, and says where', () => {
    const source = '<p></p>\n<input wrInput (input)="go($any($event.target).value, $event)" />';
    const { tree, warn } = run({ '/src/a.html': source });

    expect(read(tree, '/src/a.html')).toBe(source);
    expect(warn.join('\n')).toContain('src/a.html:2:');
    expect(warn.join('\n')).toContain('`$event` is used');
  });

  it('leaves other handler shapes and a second output alone', () => {
    const source = [
      '<input wrInput (input)="go($event.target.value)" />',
      '<input wrInput (input)="go($any($event.target).value)" (valueInput)="seen()" />',
    ].join('\n');
    const { tree, warn } = run({ '/src/a.html': source });

    expect(read(tree, '/src/a.html')).toBe(source);
    expect(warn.filter(line => line.startsWith('  src/'))).toHaveLength(2);
  });

  it('leaves a wrInput on another element and a handler that writes the value, and says why', () => {
    const source = [
      '<div wrInput (input)="go($any($event.target).value)"></div>',
      '<input wrInput (input)="$any($event.target).value = trim($any($event.target).value)" />',
    ].join('\n');
    const { tree, warn } = run({ '/src/a.html': source });

    expect(read(tree, '/src/a.html')).toBe(source);
    expect(warn.join('\n')).toContain('attaches only to');
    expect(warn.join('\n')).toContain('writes');
  });

  it('never touches an element without wrInput', () => {
    const source = [
      '<input (input)="go($any($event.target).value)" />',
      '<wr-select (input)="go($any($event.target).value)"></wr-select>',
    ].join('\n');
    const { tree, info, warn } = run({ '/src/a.html': source });

    expect(read(tree, '/src/a.html')).toBe(source);
    expect(warn).toEqual([]);
    expect(info[0]).toContain('rewrote 0');
  });

  it('rewrites an inline template and nothing else in the .ts file', () => {
    const ts = [
      "import { Component } from '@angular/core';",
      '',
      '@Component({',
      "  selector: 'app-x',",
      '  template: `<input wrInput (input)="set($any($event.target).value)" />`,',
      '})',
      'export class X {',
      '  note = \'<input wrInput (input)="set($any($event.target).value)" />\';',
      '}',
    ].join('\n');
    const { tree, info } = run({ '/src/x.ts': ts });

    expect(read(tree, '/src/x.ts')).toBe(
      ts.replace('(input)="set($any($event.target).value)" />`', '(valueInput)="set($event)" />`')
    );
    expect(info[0]).toContain('rewrote 1');
  });

  it('limits itself to --path', () => {
    const source = '<input wrInput (input)="go($any($event.target).value)" />';
    const { tree } = run({ '/src/a/a.html': source, '/src/b/b.html': source }, { path: 'src/a' });

    expect(read(tree, '/src/a/a.html')).toContain('(valueInput)="go($event)"');
    expect(read(tree, '/src/b/b.html')).toBe(source);
  });
});
