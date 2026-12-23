/** What a letter of a drawing is painted with. A dot is left empty. */
const PAINTS = {
  K: '#000000',
  W: '#ffffff',
  G: '#808080',
  L: '#fff3a8',
  Y: '#ffd23e',
  D: '#8a6a00',
  B: '#1a2f9c',
  T: '#0f8a86',
  R: '#d0261a',
} as const;

/** The drawings of the desk, 16 by 16 cells, row by row. */
const DRAWINGS = {
  page: [
    '................',
    '..KKKKKKKKK.....',
    '..KWWWWWWWKK....',
    '..KWWWWWWWKWK...',
    '..KWBBBBBWKKKK..',
    '..KWWWWWWWWWWK..',
    '..KWBBBBBBBBWK..',
    '..KWWWWWWWWWWK..',
    '..KWGGGGGGGGWK..',
    '..KWWWWWWWWWWK..',
    '..KWGGGGGGGGWK..',
    '..KWWWWWWWWWWK..',
    '..KWGGGGGWWWWK..',
    '..KWWWWWWWWWWK..',
    '..KKKKKKKKKKKK..',
    '................',
  ],
  folder: [
    '................',
    '................',
    '.DDDDDD.........',
    'DYYYYYYD........',
    'DYYYYYYYDDDDDD..',
    'DLLLLLLLLLLLLLK.',
    'DLYYYYYYYYYYYYK.',
    'DLYYYYYYYYYYYYK.',
    'DLYYYYYYYYYYYYK.',
    'DLYYYYYYYYYYYYK.',
    'DLYYYYYYYYYYYYK.',
    'DLYYYYYYYYYYYYK.',
    'DLYYYYYYYYYYYYK.',
    'DYYYYYYYYYYYYYK.',
    '.KKKKKKKKKKKKK..',
    '................',
  ],
  mine: [
    '.......K........',
    '.......K........',
    '..K..KKKKK..K...',
    '...KKKKKKKKK....',
    '...KKKKKKKKK....',
    '..KKWWKKKKKKK...',
    '..KKWWKKKKKKK...',
    'KKKKKKKKKKKKKKK.',
    '..KKKKKKKKKKK...',
    '..KKKKKKKKKKK...',
    '...KKKKKKKKK....',
    '...KKKKKKKKK....',
    '..K..KKKKK..K...',
    '.......K........',
    '.......K........',
    '................',
  ],
  flag: [
    '................',
    '...KK...........',
    '...KKRRR........',
    '...KKRRRRRR.....',
    '...KKRRRRRRRRR..',
    '...KKRRRRRRRRR..',
    '...KKRRRRRR.....',
    '...KKRRR........',
    '...KK...........',
    '...KK...........',
    '...KK...........',
    '...KK...........',
    '...KK...........',
    '.KKKKKK.........',
    '.KKKKKK.........',
    '................',
  ],
  care: [
    '.......KK.......',
    '......KYYK......',
    '......KYYK......',
    '.....KYYYYK.....',
    '.....KYKKYK.....',
    '....KYYKKYYK....',
    '....KYYKKYYK....',
    '...KYYYKKYYYK...',
    '...KYYYKKYYYK...',
    '..KYYYYKKYYYYK..',
    '..KYYYYYYYYYYK..',
    '.KYYYYYKKYYYYYK.',
    '.KYYYYYKKYYYYYK.',
    'KYYYYYYYYYYYYYYK',
    'KYYYYYYYYYYYYYYK',
    '.KKKKKKKKKKKKKK.',
  ],
  chart: [
    '................',
    '.KKKKKKKKKKKKKK.',
    '.KWWWWWWWWWWWWK.',
    '.KWWWWWWWWRRWWK.',
    '.KWWWWWWWWRRWWK.',
    '.KWWWTTWWWRRWWK.',
    '.KWWWTTWWWRRWWK.',
    '.KWWWTTYYWRRWWK.',
    '.KWBBTTYYWRRWWK.',
    '.KWBBTTYYWRRWWK.',
    '.KWBBTTYYWRRWWK.',
    '.KWBBTTYYWRRWWK.',
    '.KWBBTTYYWRRWWK.',
    '.KWWWWWWWWWWWWK.',
    '.KKKKKKKKKKKKKK.',
    '................',
  ],
} as const;

/** One colour of a drawing: every run of its cells in a row, as a path. */
const layer = (rows: readonly string[], letter: string): string =>
  rows
    .flatMap((row, y) =>
      Array.from(
        row.matchAll(new RegExp(`${letter}+`, 'g')),
        run => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`
      )
    )
    .join('');

export type PictureName = keyof typeof DRAWINGS;

export interface Layer {
  readonly fill: string;
  readonly path: string;
}

export const layers = (picture: PictureName): readonly Layer[] =>
  Object.entries(PAINTS)
    .map(([letter, fill]) => ({ fill, path: layer(DRAWINGS[picture], letter) }))
    .filter(({ path }) => path);
