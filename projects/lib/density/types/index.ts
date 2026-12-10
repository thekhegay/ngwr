/** Density scale. Components multiply their paddings by the matching multiplier. */
type WrDensityValue = 'sm' | 'md' | 'lg' | 'touch';

/** Configuration for {@link WrDensity}. */
interface WrDensityConfig {
  /**
   * Initial density used when no persisted value is present. `'auto'` is
   * `touch` under `(pointer: coarse)` and `md` otherwise, read once at boot;
   * a server renders `md`.
   * @default 'md'
   */
  readonly defaultDensity: WrDensityValue | 'auto';
  /** Storage key for persistence (via `WrStorage`). Set to `null` to disable. @default 'wr-density' */
  readonly storageKey: string | null;
  /** Attribute written to `<html>` to expose the active density. @default 'data-wr-density' */
  readonly attribute: string;
}

export type { WrDensityValue, WrDensityConfig };
