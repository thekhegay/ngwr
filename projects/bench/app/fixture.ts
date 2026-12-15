import type { Type } from '@angular/core';

/** One named interaction: gets the fixture instance and its host element. A returned promise is awaited. */
export type BenchStep<T> = (fixture: T, host: HTMLElement) => unknown;

/** What a fixture can be told about itself. */
export interface BenchFixtureOptions {
  /**
   * The fixture animates on its own while mounted, so how many frames a step
   * sees follows the clock. Its layout and style counts are reported and never
   * compared.
   */
  readonly clocked?: boolean;
}

/** One ngwr component in a typical setup, and what a user does with it. */
export interface BenchFixture extends BenchFixtureOptions {
  /** `<group>/<name>`, as `--only` matches it. */
  readonly name: string;
  readonly component: Type<unknown>;
  /** Run in this order, once per cycle. */
  readonly steps: Readonly<Record<string, BenchStep<unknown>>>;
}

export function fixture<T>(
  name: string,
  component: Type<T>,
  steps: Readonly<Record<string, BenchStep<T>>> = {},
  options: BenchFixtureOptions = {}
): BenchFixture {
  return { name, component, steps: steps as Readonly<Record<string, BenchStep<unknown>>>, ...options };
}
