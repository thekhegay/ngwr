/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * Warns, once per input per `warned` set, about `[options]` of objects bound
 * without the input that makes them render or bind: the default `displayWith`
 * prints `[object Object]`, and a primitive value with no `valueWith` never
 * matches an object option.
 *
 * @internal Shared by the entry points; not a consumer API.
 */
export function wrWarnObjectOptions(
  tag: string,
  state: {
    readonly options: readonly unknown[];
    readonly defaultDisplay: boolean;
    readonly hasValueWith: boolean;
    readonly value: unknown;
  },
  warned: Set<string>
): void {
  if (!state.options.some(option => option !== null && typeof option === 'object')) return;
  const sample = Array.isArray(state.value) ? (state.value as unknown[])[0] : state.value;
  const problems: [string, string][] = [];
  if (state.defaultDisplay) {
    problems.push(['displayWith', 'its options are objects and print as `[object Object]`']);
  }
  if (!state.hasValueWith && sample != null && typeof sample !== 'object') {
    problems.push(['valueWith', 'its options are objects and the value is a primitive, so no option matches it']);
  }
  for (const [input, reason] of problems) {
    if (warned.has(input)) continue;
    warned.add(input);
    // eslint-disable-next-line no-console -- dev-mode validation
    console.warn(`[NGWR] <${tag}>: ${reason}. Set \`[${input}]\`.`);
  }
}
