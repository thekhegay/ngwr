import { type WrThemeName } from 'ngwr/theme';

export interface SiteTheme {
  /** What `WrTheme.setName()` takes: `null` is the default look. */
  readonly value: WrThemeName | null;
  readonly label: string;
}

/** The looks a reader can put on this site. A named one also needs its stylesheet in `styles.scss`. */
export const SITE_THEMES: readonly SiteTheme[] = [
  { value: null, label: 'Default' },
  { value: 'ramsive', label: 'Ramsive' },
  { value: 'brockinger', label: 'Brockinger' },
];
