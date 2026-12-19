/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * Options of a string {@link wrQueryParam}: no `parse` or `serialize`, the
 * parameter is read and written as it stands.
 */
interface WrQueryParamStringOptions {
  /**
   * What an absent parameter reads as, and the value that removes it from the
   * address.
   * @default ''
   */
  readonly default?: string;
  /**
   * Replace the current history entry instead of pushing one, so Back skips
   * the write. One navigation carries every write of a task: it replaces only
   * when every write asked to, since an entry replaced by mistake is lost and
   * an entry pushed by mistake is one more Back.
   * @default false
   */
  readonly replaceUrl?: boolean;
}

/**
 * Options of a typed {@link wrQueryParam}. Any `T` but `string` needs all
 * three of `default`, `parse` and `serialize`: the address holds strings, and
 * the signal holds `T`.
 */
interface WrQueryParamOptions<T> extends Omit<WrQueryParamStringOptions, 'default'> {
  /**
   * What an absent parameter reads as, and the value that removes it from the
   * address: a write equal to it by `Object.is`, or serializing to the same
   * string, navigates to an address without the parameter.
   */
  readonly default: T;
  /**
   * From the address to the value. The string is user input: anything the
   * address bar accepts reaches it. A throw reads as `default`; a value the
   * function cannot read is its call, and returning `default` is the usual
   * answer.
   */
  readonly parse: (raw: string) => T;
  /**
   * From the value to the address. Called once for `default` when the signal
   * is created, so a value that serializes like the default is left out too.
   */
  readonly serialize: (value: T) => string;
}

/**
 * Options of a `wrQueryParam` whose type is a string, a number or a boolean:
 * the same as {@link WrQueryParamOptions}, but `serialize` may be left out and
 * is `String`.
 */
interface WrQueryParamPrimitiveOptions<T extends string | number | boolean> extends Omit<
  WrQueryParamOptions<T>,
  'serialize'
> {
  /**
   * From the value to the address.
   * @default String
   */
  readonly serialize?: (value: T) => string;
}

/**
 * Options of a `wrQueryParam` that holds one of a fixed list: the address is
 * read as the listed value it spells, anything else reads as `default`.
 */
interface WrQueryParamOneOfOptions<T extends string | number> extends Pick<WrQueryParamStringOptions, 'replaceUrl'> {
  /** The values the parameter may hold. A number matches the digits that spell it. */
  readonly oneOf: readonly T[];
  /** What an absent or unlisted parameter reads as, and the value that removes it from the address. */
  readonly default: T;
}

/**
 * Options of a `wrQueryParam` that holds an integer, such as a page number:
 * the address is read as a whole number no smaller than `min` and no larger
 * than `max`, anything else reads as `default`.
 */
interface WrQueryParamIntegerOptions extends Pick<WrQueryParamStringOptions, 'replaceUrl'> {
  readonly integer: true;
  /**
   * The smallest value read from the address.
   * @default 0
   */
  readonly min?: number;
  /** The largest value read from the address. */
  readonly max?: number;
  /**
   * What an absent or out-of-range parameter reads as, and the value that removes it from the address.
   * @default min
   */
  readonly default?: number;
}

/** Every shape of options one parameter of a {@link wrQueryParams} group takes. */
type WrQueryParamSpec =
  | WrQueryParamStringOptions
  | WrQueryParamOneOfOptions<string | number>
  | WrQueryParamIntegerOptions
  // `any` so a `serialize` written inline in a group takes its parameter's type from `parse`
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  | WrQueryParamOptions<any>;

/** The value one parameter of a {@link wrQueryParams} group holds, read off its options. */
type WrQueryParamSpecValue<S> = S extends { readonly parse: (raw: string) => infer T }
  ? T
  : S extends { readonly oneOf: readonly (infer T)[] }
    ? T
    : S extends { readonly integer: true }
      ? number
      : string;

/** The object a {@link wrQueryParams} group holds. */
type WrQueryParamsValue<S extends Readonly<Record<string, WrQueryParamSpec>>> = {
  readonly [K in keyof S]: WrQueryParamSpecValue<S[K]>;
};

/** Options of a {@link wrQueryParams} group. */
interface WrQueryParamsOptions<K extends string = string> extends Pick<WrQueryParamStringOptions, 'replaceUrl'> {
  /**
   * Keys set back to their default whenever a `patch` changes another key
   * and does not name them itself: the page number of a filter bar.
   */
  readonly resets?: readonly K[];
}

export type {
  WrQueryParamIntegerOptions,
  WrQueryParamOneOfOptions,
  WrQueryParamOptions,
  WrQueryParamPrimitiveOptions,
  WrQueryParamSpec,
  WrQueryParamSpecValue,
  WrQueryParamStringOptions,
  WrQueryParamsOptions,
  WrQueryParamsValue,
};
