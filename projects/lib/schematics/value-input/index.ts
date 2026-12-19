/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { type Rule, type SchematicContext, SchematicsException, type Tree } from '@angular-devkit/schematics';
import * as ts from 'typescript';

import { propertyKey } from '../utility/ast';

import type { Schema } from './schema';

/** A binding the codemod found on a `wrInput` element and did not rewrite. */
interface Skipped {
  /** Offset of the `(input)` attribute in the text that was scanned. */
  readonly offset: number;
  readonly reason: string;
}

interface Rewrite {
  readonly text: string;
  readonly rewritten: number;
  readonly skipped: readonly Skipped[];
}

/** An open tag; every quoted value is consumed as a pair, so a `>` inside a binding does not end the tag. */
const OPEN_TAG = /<([A-Za-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
const ATTRIBUTE = /([^\s=<>"'/]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>"']+))?/g;
const TARGET_VALUE = /\$any\(\s*\$event\.target\s*\)\.value(?![\w$])/g;
const ASSIGNED_VALUE = /\$any\(\s*\$event\.target\s*\)\.value\s*=(?!=)/;

const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git', '.cache', '.angular', 'coverage', '.next', '.nuxt']);

/**
 * Rewrites `(input)="x($any($event.target).value)"` to `(valueInput)="x($event)"` on every element of
 * `template` that carries `wrInput`. A handler is rewritten only when `$event` is used nowhere else in it.
 */
function rewriteValueInput(template: string): Rewrite {
  const edits: { start: number; end: number; text: string }[] = [];
  const skipped: Skipped[] = [];

  for (const tag of template.matchAll(OPEN_TAG)) {
    const attrsStart = tag.index + 1 + tag[1].length;
    const attrs = [...tag[2].matchAll(ATTRIBUTE)].map(match => ({
      name: match[1],
      value: match[2],
      start: attrsStart + match.index,
      valueStart: attrsStart + match.index + match[0].length - (match[2]?.length ?? 0),
    }));

    if (!attrs.some(attr => attr.name === 'wrInput')) continue;

    const input = attrs.find(attr => attr.name === '(input)');
    if (!input) continue;

    const skip = (reason: string): void => void skipped.push({ offset: input.start, reason });

    if (!/^(input|textarea)$/i.test(tag[1])) {
      skip('`wrInput` attaches only to `<input>` and `<textarea>`');
      continue;
    }
    if (attrs.some(attr => attr.name === '(valueInput)')) {
      skip('the element already has `(valueInput)`');
      continue;
    }
    if (input.value === undefined || !/^["']/.test(input.value)) {
      skip('the handler is not a quoted expression');
      continue;
    }

    const handler = input.value.slice(1, -1);
    const next = handler.replace(TARGET_VALUE, '$event');
    if (next === handler) {
      skip('the handler does not read `$any($event.target).value`');
      continue;
    }
    if (ASSIGNED_VALUE.test(handler)) {
      skip('the handler writes `$any($event.target).value`');
      continue;
    }
    if (handler.replace(TARGET_VALUE, '').includes('$event')) {
      skip('`$event` is used in the handler besides `$any($event.target).value`');
      continue;
    }

    edits.push({ start: input.start, end: input.start + '(input)'.length, text: '(valueInput)' });
    edits.push({ start: input.valueStart + 1, end: input.valueStart + 1 + handler.length, text: next });
  }

  let text = template;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    text = text.slice(0, edit.start) + edit.text + text.slice(edit.end);
  }

  return { text, rewritten: edits.length / 2, skipped };
}

/** The `[start, end)` of every string `template` of a `@Component({ ... })` in `source`. */
function inlineTemplates(source: string): [number, number][] {
  const found: [number, number][] = [];
  const file = ts.createSourceFile('component.ts', source, ts.ScriptTarget.Latest, true);

  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'Component' &&
      node.arguments[0] &&
      ts.isObjectLiteralExpression(node.arguments[0])
    ) {
      for (const prop of node.arguments[0].properties) {
        if (
          ts.isPropertyAssignment(prop) &&
          propertyKey(prop.name) === 'template' &&
          ts.isStringLiteralLike(prop.initializer)
        ) {
          found.push([prop.initializer.getStart(file) + 1, prop.initializer.getEnd() - 1]);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);

  return found;
}

function lineOf(text: string, offset: number): number {
  return text.slice(0, offset).split('\n').length;
}

/**
 * `ng g ngwr:value-input [--path dir]`: moves `(input)` handlers on `wrInput` elements to `(valueInput)`.
 * An optional codemod, never run by `ng update`: it rewrites only what keeps its meaning and lists the rest.
 */
function valueInput(options: Schema): Rule {
  return (tree: Tree, context: SchematicContext) => {
    const folder = (options.path ?? '').trim().replace(/^\.\/|^\/+|\/+$/g, '');
    const root = folder && folder !== '.' ? `/${folder}` : '/';
    if (root !== '/' && !tree.getDir(root).subfiles.length && !tree.getDir(root).subdirs.length) {
      throw new SchematicsException(`ngwr:value-input: ${options.path} is not a folder with files in it.`);
    }

    let rewritten = 0;
    const left: string[] = [];

    const scan = (path: string, text: string, range: [number, number]): string => {
      const result = rewriteValueInput(text.slice(range[0], range[1]));
      rewritten += result.rewritten;
      for (const skip of result.skipped) {
        left.push(`${path.slice(1)}:${lineOf(text, range[0] + skip.offset)}: ${skip.reason}`);
      }

      return result.text;
    };

    const visit = (dir: string): void => {
      const entry = tree.getDir(dir);
      for (const file of entry.subfiles) {
        const path = `${dir === '/' ? '' : dir}/${file}`;
        const lower = path.toLowerCase();
        if (!lower.endsWith('.html') && !lower.endsWith('.ts')) continue;

        const original = tree.readText(path);
        if (!original.includes('wrInput') || !original.includes('(input)')) continue;

        let next: string;
        if (lower.endsWith('.html')) {
          next = scan(path, original, [0, original.length]);
        } else {
          let from = 0;
          next = '';
          for (const [start, end] of inlineTemplates(original)) {
            next += original.slice(from, start) + scan(path, original, [start, end]);
            from = end;
          }
          next += original.slice(from);
        }
        if (next !== original) tree.overwrite(path, next);
      }
      for (const sub of entry.subdirs) {
        if (!IGNORE_DIRS.has(sub)) visit(`${dir === '/' ? '' : dir}/${sub}`);
      }
    };
    visit(root);

    context.logger.info(`ngwr value-input: rewrote ${rewritten} binding(s) to (valueInput).`);
    if (left.length) {
      context.logger.warn(`Left ${left.length} (input) binding(s) on wrInput elements alone:`);
      for (const line of left) context.logger.warn(`  ${line}`);
    }

    return tree;
  };
}

export { rewriteValueInput };
export default valueInput;
