/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import * as ts from 'typescript';

/**
 * The key a property name spells, a quoted or a `['computed']` string one included; `''` for a name only
 * a run can tell, such as `[key]`.
 */
export function propertyKey(name: ts.Node | undefined): string {
  if (!name) return '';
  if (ts.isComputedPropertyName(name)) return ts.isStringLiteralLike(name.expression) ? name.expression.text : '';
  return ts.isIdentifier(name) || ts.isStringLiteralLike(name) ? name.text : '';
}

/** `node` without the parentheses and the `as`, `satisfies` and `<T>` assertions around it. */
export function unwrap(node: ts.Expression): ts.Expression {
  while (
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isTypeAssertionExpression(node) ||
    ts.isParenthesizedExpression(node)
  ) {
    node = node.expression;
  }
  return node;
}
