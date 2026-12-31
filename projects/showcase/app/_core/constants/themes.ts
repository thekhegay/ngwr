import { type WrThemeName } from 'ngwr/theme';

export interface SiteTheme {
  /** What `WrTheme.setName()` takes: `null` is the default look. */
  readonly value: WrThemeName | null;
  readonly label: string;
  /** One line under the name. */
  readonly line: string;
}

/** The looks a reader can put on this site. A named one also needs `styles/themes/<name>.scss` and its bundle in `angular.json`. */
export const SITE_THEMES: readonly SiteTheme[] = [
  { value: null, label: 'Default', line: 'Flat surfaces, thin borders' },
  { value: 'ramsive', label: 'Ramsive', line: 'A tribute to Dieter Rams and Jony Ive' },
  {
    value: 'brockinger',
    label: 'Brockinger',
    line: 'A tribute to Josef Müller-Brockmann and Max Miedinger',
  },
  {
    value: 'rodkovsky',
    label: 'Rodkovsky',
    line: 'A tribute to Alexander Rodchenko and Vladimir Mayakovsky',
  },
  {
    value: 'danneburn',
    label: 'Danneburn',
    line: 'A tribute to Richard Danne and Bruce Blackburn',
  },
  {
    value: 'tanakoike',
    label: 'Tanakoike',
    line: 'A tribute to Ikko Tanaka and Kazuko Koike',
  },
  {
    value: 'beckston',
    label: 'Beckston',
    line: 'A tribute to Harry Beck and Edward Johnston',
  },
  { value: 'ratzlaff', label: 'Ratzlaff', line: 'A tribute to Cordell Ratzlaff' },
  { value: 'kare', label: 'Kare', line: 'A tribute to Susan Kare' },
  { value: 'tufte', label: 'Tufte', line: 'A tribute to Edward Tufte' },
  {
    value: 'yamaeda',
    label: 'Yamaeda',
    line: 'A tribute to Ayao Yamana and Mitsugu Maeda',
  },
  { value: 'imhof', label: 'Imhof', line: 'A tribute to Eduard Imhof' },
  {
    value: 'howlivan',
    label: 'Howlivan',
    line: 'A tribute to Virginia Howlett and Kent Sullivan',
  },
  {
    value: 'oxendrup',
    label: 'Oxendrup',
    line: 'A tribute to Ootje Oxenaar and Jaap Drupsteen',
  },
  {
    value: 'dreybass',
    label: 'Dreybass',
    line: 'A tribute to Henry Dreyfuss and Saul Bass',
  },
  {
    value: 'wisskho',
    label: 'Wisskho',
    line: 'A tribute to Benno Wissing and Kho Liang Ie',
  },
  {
    value: 'chaudring',
    label: 'Chaudring',
    line: 'A tribute to Bas Ording and Imran Chaudhri',
  },
  {
    value: 'herkins',
    label: 'Herkins',
    line: 'A tribute to John Herschel and Anna Atkins',
  },
];
