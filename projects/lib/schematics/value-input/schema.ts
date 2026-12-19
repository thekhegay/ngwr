/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/** Inputs accepted by `ng g ngwr:value-input`. Mirrors `schema.json`. */
export interface Schema {
  /** Folder to rewrite, from the workspace root. Defaults to the whole workspace. */
  path?: string;
}
