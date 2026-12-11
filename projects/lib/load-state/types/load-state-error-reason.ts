/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * The line under the default failure's title: `true` for the sentence of an
 * HTTP error, `false` for none, a string for that text, or a function of the
 * error whose blank, `null` or `undefined` answer means no line.
 */
export type WrLoadStateErrorReason = boolean | string | ((error: unknown) => string | null | undefined);
