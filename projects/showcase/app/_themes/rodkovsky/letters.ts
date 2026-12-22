/**
 * Block letters built from straight strokes of one thickness, like letters cut
 * from paper. A line of them stretches to any width while the stroke stays.
 */

/**
 * Strokes as polylines of `x,y` points on the centre of the stroke, over the
 * width of the letter to its height of 1.
 *
 * `l c r` and `t m b` put the stroke against an edge or in the middle, a number
 * is a share of the way between them. `L R T B` run to the very edge, `TT BB`
 * past it, where the box of the letter cuts them. `*` cuts the corner and `z`
 * closes the line.
 */
const GLYPHS: Readonly<Record<string, readonly [width: number, ...strokes: string[]]>> = {
  A: [1.05, '-.1,BB .25,t .75,t 1.1,BB', '.1,.66 .9,.66'],
  B: [1, 'l,t .88*,t .88*,m l,m', 'l,T l,B', 'l,m r*,m r*,b l,b'],
  C: [0.95, 'r,.27 r*,t l*,t l*,b r*,b r,.73'],
  D: [1, 'l,t r*,t r*,b l,b z'],
  E: [0.9, 'R,t l,t l,b R,b', 'l,m .9,m'],
  F: [0.86, 'R,t l,t l,B', 'l,m .85,m'],
  G: [1, 'r,.27 r*,t l*,t l*,b r,b r,m .5,m'],
  H: [1, 'l,T l,B', 'r,T r,B', 'l,m r,m'],
  // As wide as its stroke, however the line stretches.
  I: [0, 'c,T c,B'],
  K: [1, 'l,T l,B', '1.3,TT .16,m 1.3,BB'],
  L: [0.82, 'l,T l,b R,b'],
  M: [1.25, 'l,B l,T', 'r,B r,T', 'l,-.12 c,.62 r,-.12'],
  N: [1.05, 'l,B l,T', 'r,B r,T', 'l,-.14 r,1.14'],
  O: [1, 'l*,t r*,t r*,b l*,b z'],
  P: [0.95, 'l,B l,t r*,t r*,.56 l,.56'],
  R: [1, 'l,B l,t r*,t r*,.54 l,.54', '.4,.54 1.15,BB'],
  S: [0.95, 'R,t l*,t l*,m r*,m r*,b L,b'],
  T: [0.95, 'L,t R,t', 'c,T c,B'],
  U: [1, 'l,T l*,b r*,b r,T'],
  V: [1.05, '-.15,TT .4,b .6,b 1.15,TT'],
  W: [1.35, 'l,T l,B', 'r,T r,B', 'l,1.12 c,.38 r,1.12'],
  Y: [1, 'l,T l*,.52 r*,.52 r,T', 'c,.52 c,B'],
  '0': [1, 'l*,t r*,t r*,b l*,b z'],
  '1': [0.62, 'L,t .8,t', '.8,T .8,B'],
  '2': [0.95, 'L,t r*,t r*,m l*,m l,b R,b'],
  '3': [0.95, 'L,t r*,t r*,m .3,m', '.3,m r*,m r*,b L,b'],
  '4': [1, 'l,T l,.64 R,.64', '.76,T .76,B'],
  '5': [0.95, 'R,t l,t l,m r*,m r*,b L,b'],
  '6': [0.95, 'R,t l*,t l*,b r*,b r*,m l,m'],
  '7': [0.9, 'L,t r,t .3,BB'],
  '8': [1, 'l*,t r*,t r*,m l*,m z', 'l*,m r*,m r*,b l*,b z'],
  '9': [0.95, 'L,b r*,b r*,t l*,t l*,m r,m'],
};

const SPACE = 0.5;
/** The width of a letter to its height when nothing stretches the line. */
const NATURAL = 0.68;

interface BlockLetter {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly path: string;
}

/** Shares of the free width a line hands out, and what it gives away before that. */
function measure(text: string, stroke: number): { readonly shares: number; readonly fixed: number } {
  let shares = 0;
  let fixed = stroke * 0.55 * (text.length - 1);
  for (const char of text) {
    const width = char === ' ' ? SPACE : GLYPHS[char][0];
    if (width) shares += width;
    else fixed += stroke;
  }
  return { shares, fixed };
}

/** How wide a line is when each letter keeps its own proportions. */
function blockWidth(text: string, height: number, stroke: number): number {
  const { shares, fixed } = measure(text, stroke);
  return Math.round(shares * height * NATURAL + fixed);
}

/** A line of block letters `width` wide. The first and the last stand `ends` taller. */
function setBlockText(text: string, width: number, height: number, stroke: number, ends = 0): readonly BlockLetter[] {
  const { shares, fixed } = measure(text, stroke);
  const unit = (width - fixed) / shares;
  const letters: BlockLetter[] = [];
  let x = 0;

  for (const [i, char] of [...text].entries()) {
    const own = char === ' ' ? SPACE * unit : GLYPHS[char][0] * unit || stroke;
    if (char !== ' ') {
      const taller = i === 0 || i === text.length - 1 ? ends : 0;
      const box = height + taller;
      letters.push({ x: round(x), y: -taller, width: round(own), height: box, path: draw(char, own, box, stroke) });
    }
    x += own + stroke * 0.55;
  }
  return letters;
}

function draw(char: string, width: number, height: number, stroke: number): string {
  const half = stroke / 2;
  const columns: Readonly<Record<string, number>> = { L: 0, l: half, c: width / 2, r: width - half, R: width };
  const rows: Readonly<Record<string, number>> = {
    TT: -stroke * 1.5,
    T: 0,
    t: half,
    m: height / 2,
    b: height - half,
    B: height,
    BB: height + stroke * 1.5,
  };
  const [, ...strokes] = GLYPHS[char];

  return strokes
    .map(line => {
      const closed = line.endsWith(' z');
      const points = (closed ? line.slice(0, -2) : line).split(' ').map(point => {
        const [column, row] = point.replace('*', '').split(',');
        return {
          x: columns[column] ?? half + Number(column) * (width - stroke),
          y: rows[row] ?? half + Number(row) * (height - stroke),
          cut: point.includes('*'),
        };
      });
      const corners = points.flatMap(({ x, y, cut }, i) => {
        const open = !closed && (i === 0 || i === points.length - 1);
        if (!cut || open) return [`${round(x)} ${round(y)}`];
        return [points.at(i - 1)!, points[(i + 1) % points.length]].map(next => {
          const length = Math.hypot(next.x - x, next.y - y);
          const step = Math.min(stroke * 0.62, length * 0.45) / length;
          return `${round(x + (next.x - x) * step)} ${round(y + (next.y - y) * step)}`;
        });
      });
      return `M${corners.join('L')}${closed ? 'Z' : ''}`;
    })
    .join('');
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

export { blockWidth, setBlockText };
