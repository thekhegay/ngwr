/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * Lower-cases and strips combining marks, so `Zoë` and `zoe`, or `Артём` and
 * `Артем`, read the same. Fold both the query and the text it is matched against.
 *
 * @internal Shared by the entry points; not a consumer API.
 */
export function wrFoldSearchText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
}
