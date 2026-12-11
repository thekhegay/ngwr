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
