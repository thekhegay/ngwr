import { wrSvgIcon, type WrIconDef } from 'ngwr/icon';

/** Signs with a line thick enough for a ball of 18 pixels. */
const DRAWINGS = {
  note: 'M12 11V19M12 5V5.01',
  good: 'M4.5 12.5L9.5 17.5 19.5 7',
  care: 'M12 4.5V13M12 19V19.01',
  bad: 'M6 6L18 18M18 6L6 18',
  fresh: 'M12 4.5V19.5M4.5 12H19.5',
  sent: 'M4 12H19M12.5 5.5L19 12 12.5 18.5',
} as const;

const SIGN_ICONS: WrIconDef[] = Object.entries(DRAWINGS).map(([name, path]) =>
  wrSvgIcon(
    `sign-${name}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><path d="${path}" /></svg>`
  )
);

export { SIGN_ICONS };
