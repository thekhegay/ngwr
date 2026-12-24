import type { WrAlertType } from 'ngwr/alert';
import type { WrIconName } from 'ngwr/icon';

/** Icons of a theme's own for its messages and statuses. */
export type ThemeSigns = Partial<Record<WrAlertType | 'fresh', WrIconName>>;

/** What a theme says about each group of controls. */
export interface ThemeNotes {
  readonly buttons: string;
  readonly fields: string;
  readonly choices: string;
  readonly charts: string;
  readonly table: string;
  readonly navigation: string;
  readonly messages: string;
  readonly windows: string;
}
