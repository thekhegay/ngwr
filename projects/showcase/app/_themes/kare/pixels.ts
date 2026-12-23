import { wrSvgIcon, type WrIconDef } from 'ngwr/icon';

/** Every drawing of the page, 16 by 16 cells. */
const DRAWINGS = {
  good: '0000 0000 0000 0000 0008 0018 0030 0060 10c0 1980 0f00 0600 0000 0000 0000 0000',
  care: '0000 0000 0180 0180 03c0 0240 0660 0db0 0db0 1998 1008 300c 300c 7ffe 0000 0000',
  bad: '0000 0000 0000 1818 0c30 0660 03c0 0180 03c0 0660 0c30 1818 0000 0000 0000 0000',
  note: '0000 0000 01c0 01c0 0000 07c0 01c0 01c0 01c0 01c0 01c0 07f0 0000 0000 0000 0000',
  plus: '0000 0000 0180 0180 0180 0180 0180 3ffc 3ffc 0180 0180 0180 0180 0180 0000 0000',
  search: '0000 0f80 1040 2020 2020 2020 2020 2020 1040 0fc0 0070 0038 001c 000c 0000 0000',
  left: '0000 0000 0040 00c0 01c0 03c0 07c0 0fc0 0fc0 07c0 03c0 01c0 00c0 0040 0000 0000',
  right: '0000 0000 0200 0300 0380 03c0 03e0 03f0 03f0 03e0 03c0 0380 0300 0200 0000 0000',
  bell: '0000 0180 07e0 0810 0810 1008 1008 1008 1008 2004 4002 7ffe 0240 0180 0000 0000',
  copy: '0000 3f80 2080 27f0 2418 241c 2404 25e4 2404 3de4 0404 0404 07fc 0000 0000 0000',
  save: '0000 0000 0000 0180 0180 0180 0180 0db0 07e0 03c0 0180 0000 0000 1ff8 0000 0000',
  cart: '0000 7000 1000 1ffe 1002 0804 0804 07f0 0400 07f8 0000 0318 0318 0000 0000 0000',
  box: '0000 0180 0660 1818 6186 581a 4662 4182 4082 4082 409a 6096 1898 06b0 0180 0000',
  people: '0000 03c0 0420 0420 0420 03c0 0180 0ff0 1008 2004 2004 3ffc 0000 0000 0000 0000',
  chart: '0000 4000 4030 4030 4030 41b0 41b0 4db0 4db0 4db0 4db0 4000 7ffc 0000 0000 0000',
  gear: '0000 03c0 324c 2c34 1008 23c4 6426 4422 4422 6426 23c4 1008 2c34 324c 03c0 0000',
  trash: '0000 03c0 3ffc 0000 1ff8 1008 1548 1548 1548 1548 1548 1548 1008 1ff8 0000 0000',
  home: '0300 0498 0858 1038 2018 4008 fff6 2010 2790 2490 2490 2590 2490 2490 3ff0 0000',
  fish: '0000 0000 0000 83e0 cc18 b004 8012 8001 8002 b004 cc18 83e0 0000 0000 0000 0000',
  cup: '0000 0880 0440 0880 0000 7ff0 401e 4012 4012 4012 401c 2020 1fc0 0000 7ffc 0000',
  doc: '0000 3fc0 2060 2050 2078 2008 2fe8 2008 2fe8 2008 2f88 2008 2008 3ff8 0000 0000',
} as const;

const rowsOf = (rows: string, width = 16): Pixels =>
  rows.split(' ').map(row => parseInt(row, 16).toString(2).padStart(width, '0'));

const icon = (name: string, picture: Drawing): WrIconDef =>
  wrSvgIcon(
    name,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges"><path d="${pixelPath(drawing(picture))}"/></svg>`
  );

/** A picture of cells, row by row: `1` is ink, `0` is paper. */
export type Pixels = readonly string[];

export type Drawing = keyof typeof DRAWINGS;

export const drawing = (name: Drawing): Pixels => rowsOf(DRAWINGS[name]);

/** The ink of a picture as one path, a unit to a cell. */
export function pixelPath(rows: Pixels): string {
  return rows
    .flatMap((row, y) =>
      Array.from(row.matchAll(/1+/g), ({ 0: run, index }) => `M${index} ${y}h${run.length}v1h-${run.length}z`)
    )
    .join('');
}

/** A pattern as an image for a mask. A cell is two pixels wide. */
export const patternImage = (rows: Pixels): string =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 8 8" shape-rendering="crispEdges"><path d="${pixelPath(rows)}"/></svg>`
  )}")`;

/** The name of the theme, 31 by 10 cells. */
export const WORD: Pixels = rowsOf(
  '60000000 60000000 60000000 663e6e3e 6c037b63 783f6063 7863607f 6c636060 66636063 633f603e',
  31
);

/** What a desk may be covered with, 8 by 8 cells. */
export const PATTERNS: readonly { readonly name: string; readonly rows: Pixels }[] = [
  { name: 'Dots', rows: rowsOf('88 00 22 00 88 00 22 00', 8) },
  { name: 'Sparse dots', rows: rowsOf('80 00 00 00 08 00 00 00', 8) },
  { name: 'Half', rows: rowsOf('aa 55 aa 55 aa 55 aa 55', 8) },
  { name: 'Dense', rows: rowsOf('77 dd 77 dd 77 dd 77 dd', 8) },
  { name: 'Lines', rows: rowsOf('ff 00 00 00 ff 00 00 00', 8) },
  { name: 'Slant', rows: rowsOf('11 22 44 88 11 22 44 88', 8) },
  { name: 'Grid', rows: rowsOf('ff 80 80 80 80 80 80 80', 8) },
  { name: 'Bricks', rows: rowsOf('ff 80 80 80 ff 08 08 08', 8) },
  { name: 'Waves', rows: rowsOf('81 42 24 18 00 00 00 00', 8) },
  { name: 'Crosses', rows: rowsOf('20 70 20 00 02 07 02 00', 8) },
  { name: 'Basket', rows: rowsOf('f0 00 f0 00 0a 0a 0a 0a', 8) },
  { name: 'Plain', rows: rowsOf('00 00 00 00 00 00 00 00', 8) },
];

/** The signs of the theme, and the site's own icons drawn in cells under the names they have elsewhere. */
export const PIXEL_ICONS: WrIconDef[] = [
  icon('pixel-note', 'note'),
  icon('pixel-good', 'good'),
  icon('pixel-care', 'care'),
  icon('pixel-bad', 'bad'),
  icon('pixel-new', 'plus'),
  icon('box', 'box'),
  icon('caret-back', 'left'),
  icon('caret-forward', 'right'),
  icon('cart', 'cart'),
  icon('chart', 'chart'),
  icon('copy', 'copy'),
  icon('download', 'save'),
  icon('plus', 'plus'),
  icon('search', 'search'),
  icon('settings', 'gear'),
  icon('trash', 'trash'),
  icon('users', 'people'),
];
