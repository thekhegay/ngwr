import { wrSvgIcon, type WrIconDef } from 'ngwr/icon';

/** A sign drawn by hand, in one stroke wide enough for a tag. */
const sign = (name: string, body: string, width = 3.4): WrIconDef =>
  wrSvgIcon(
    name,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
  );

const CROSS = 'M4.8 4.4C9.5 9.5 14.3 14.6 19.5 19.3M19.3 4.8C14.2 9.500 9.300 14.300 4.700 19.600';
const dot = (x: number, y: number, r: number): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;

/** A face for each person of the team, on a colour of its own. */
const face = (color: string, body: string, eyes = ''): string =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 58 58" width="116" height="116"><path fill="${color}" d="M-5-5h58v58h-58z"/><g fill="#fdf3e2" stroke="#2a211c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${body}</g>${eyes}</svg>`
  )}`;
const HEAD = 'M10 26C8 10 18 6 25 6C33 6 41 11 38 27C36 38 30 43 24 43C18 43 12 38 10 26Z';
const line = (d: string): string => `<path fill="none" d="${d}"/>`;
const eyes = (y: number): string =>
  `<g fill="#2a211c"><circle cx="18" cy="${y}" r="1.7"/><circle cx="30" cy="${y}" r="1.7"/></g>`;

/** The signs the page puts on its messages and states. */
export const HAND_ICONS: WrIconDef[] = [
  sign(
    'hand-good',
    '<path d="M13 3.5C7.3 2.9 3.3 7 3.400 12.200C3.600 17.300 7.400 20.900 12.200 20.700C17.200 20.500 20.800 16.700 20.600 11.800C20.400 7.100 17 3.700 11.300 3.800"/>'
  ),
  sign(
    'hand-care',
    '<path d="M12.300 3.500C9.700 9 6.700 14.300 3.200 19.700C9.100 20 15 19.900 20.900 19.600C17.800 14.500 14.800 9.200 11.900 4"/>'
  ),
  sign('hand-bad', `<path d="${CROSS}"/>`),
  sign(
    'hand-note',
    `<path d="${CROSS}"/>${dot(12, 4.2, 2.1)}${dot(12, 19.9, 2.1)}${dot(4.1, 12, 2.1)}${dot(19.9, 12, 2.1)}`
  ),
  sign('hand-new', dot(12, 12, 8)),
];

export const FACES: readonly string[] = [
  face(
    '#dd7f8d',
    `<path d="${HEAD}"/>${line('M10 24C16 21 20 17 22 12C27 18 32 21 38 22M10 24C7 32 8 38 10 42M38 22C41 31 40 38 38 42M21 35C23 37 26 37 28 35')}`,
    eyes(28)
  ),
  face(
    '#dc9a1a',
    `<path d="${HEAD}"/>${line('M10 20C16 16 32 15 38 20M14 9L18 16M24 6V15M34 9L30 16M20 36H28')}`,
    eyes(27)
  ),
  face(
    '#2467a3',
    `<circle cx="24" cy="7" r="5"/><path d="M10 27C8 13 17 9 24 9C32 9 40 13 38 28C36 39 30 43 24 43C18 43 12 39 10 27Z"/>${line('M10 24C14 16 34 16 38 24M20 35C22 38 26 38 28 35M14 28a4 4 0 1 0 8 0a4 4 0 1 0-8 0M26 28a4 4 0 1 0 8 0a4 4 0 1 0-8 0M22 28H26')}`
  ),
  face(
    '#6d8a2a',
    `<path d="${HEAD}"/>${line('M15 23H20M28 23H33M12 33C16 30 20 34 24 32C28 34 32 30 36 33M22 37H26')}`,
    eyes(27)
  ),
];
