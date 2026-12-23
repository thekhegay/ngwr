/** The line everything is measured in: a letter is 5 lines wide and 7 high. */
const LINE = 26;
const WORD = 'danneburn';

/** A letter on `base` with its left edge at `x`. Every bend has one radius. */
function drawLetter(letter: string, x: number, base: number): string {
  const r = 1.75 * LINE;
  const left = x + LINE / 2;
  const right = x + 4.5 * LINE;
  const top = base - 6.5 * LINE;
  const bottom = base - LINE / 2;
  const bowl =
    `M${left + r} ${top}H${right - r}A${r} ${r} 0 0 1 ${right} ${top + r}V${bottom - r}` +
    `A${r} ${r} 0 0 1 ${right - r} ${bottom}H${left + r}A${r} ${r} 0 0 1 ${left} ${bottom - r}V${top + r}` +
    `A${r} ${r} 0 0 1 ${left + r} ${top}Z`;
  const stem = `M${left} ${base}V${base - 7 * LINE}M${left} ${top + r}A${r} ${r} 0 0 1 ${left + r} ${top}`;

  switch (letter) {
    case 'a':
      return `${bowl}M${right} ${base - 7 * LINE}V${base}`;
    case 'b':
      return `${bowl}M${left} ${base - 11 * LINE}V${base}`;
    case 'e':
      return (
        `M${left} ${(top + bottom) / 2}H${right}V${top + r}A${r} ${r} 0 0 0 ${right - r} ${top}H${left + r}` +
        `A${r} ${r} 0 0 0 ${left} ${top + r}V${bottom - r}A${r} ${r} 0 0 0 ${left + r} ${bottom}H${x + 5 * LINE}`
      );
    case 'n':
      return `${stem}H${right - r}A${r} ${r} 0 0 1 ${right} ${top + r}V${base}`;
    case 'r':
      return `${stem}H${x + 3.5 * LINE}`;
    case 'u':
      return (
        `M${left} ${base - 7 * LINE}V${bottom - r}A${r} ${r} 0 0 0 ${left + r} ${bottom}H${right - r}` +
        `A${r} ${r} 0 0 0 ${right} ${bottom - r}M${right} ${base - 7 * LINE}V${base}`
      );
    default:
      return bowl;
  }
}

export interface DrawnWord {
  /** One path per letter. The ascender of the first one is `flight`. */
  readonly letters: readonly string[];
  /** Up from the first letter, round the corner and along the top. */
  readonly flight: string;
  readonly lamp: { readonly x: number; readonly y: number; readonly r: number };
  /** The guides of the drawing, thin. */
  readonly guides: string;
  readonly marks: readonly { readonly x: number; readonly y: number; readonly text: number }[];
}

/** The name in a box of 1400 by 616. */
export function drawWord(): DrawnWord {
  const start = 30;
  const base = 566;
  const letters: string[] = [];
  let x = start;
  for (const letter of WORD) {
    letters.push(drawLetter(letter, x, base));
    x += (letter === 'r' ? 4.5 : 6) * LINE;
  }

  const end = x - LINE;
  const stem = start + 4.5 * LINE;
  const top = 30 + LINE / 2;
  const bend = 3 * LINE;
  const height = base - 7 * LINE;
  const rule = base + 12;

  return {
    letters,
    flight: `M${stem} ${base}V${top + bend}A${bend} ${bend} 0 0 1 ${stem + bend} ${top}H${end - 3 * LINE}`,
    lamp: { x: end - LINE, y: top, r: LINE },
    guides: [
      `M0 ${base + 0.5}H1400M0 ${height + 0.5}H1400M${start + 29 * LINE + 40} ${base - 11 * LINE + 0.5}H1400`,
      `M${end + 16.5} ${height}V${base}M${start} ${rule + 9.5}H${start + 6 * LINE}`,
      ...[0, 5, 6].map(step => `M${start + step * LINE + 0.5} ${rule}v18`),
    ].join(''),
    marks: [
      { x: start + 2.5 * LINE, y: rule + 30, text: 5 },
      { x: start + 5.5 * LINE, y: rule + 30, text: 1 },
      { x: end + 28, y: (height + base) / 2 + 5, text: 7 },
    ],
  };
}
