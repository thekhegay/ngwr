/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * The cache of an impure pipe: `write` runs again only when an argument differs
 * from the last call's by `Object.is`.
 *
 * @internal
 */
export function lastText(): (args: readonly unknown[], write: () => string) => string {
  let last: readonly unknown[] | null = null;
  let text = '';
  return (args, write) => {
    if (!last || args.some((arg, i) => !Object.is(arg, last![i]))) {
      text = write();
      last = args;
    }
    return text;
  };
}
