/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

// Filters fold the same item texts on every keystroke, and the fold costs about
// ten times a plain lower-case, so its results are kept, up to a bound.
const FOLD_CACHE_SIZE = 10_000;
const folds = new Map<string, string>();

/**
 * Lower-cases and strips combining marks, so `Zoë` and `zoe`, or `Артём` and
 * `Артем`, read the same. Fold both the query and the text it is matched against.
 *
 * @internal Shared by the entry points; not a consumer API.
 */
export function wrFoldSearchText(text: string): string {
  let folded = folds.get(text);
  if (folded === undefined) {
    folded = text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
    if (folds.size >= FOLD_CACHE_SIZE) folds.clear();
    folds.set(text, folded);
  }
  return folded;
}
