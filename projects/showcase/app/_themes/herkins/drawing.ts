/** Strokes of one width, in one path. */
interface Stroke {
  readonly width: number;
  readonly d: string;
}

/** Where a line starts, and the way it goes, in radians. */
type Start = readonly [x: number, y: number, angle: number];
type Dice = (from: number, to: number) => number;

interface WeedShape {
  readonly from: Start;
  readonly length: number;
  readonly width: number;
  /** How many times it splits. */
  readonly forks: number;
  /** How far the two ends stand apart. */
  readonly wide: number;
  readonly seed: number;
}

interface FernShape {
  readonly from: Start;
  readonly pairs: number;
  /** The longest leaf. */
  readonly reach: number;
  readonly bend: number;
  readonly step: number;
  readonly seed: number;
}

interface FeatherShape {
  readonly from: Start;
  readonly barbs: number;
  /** The longest barb. */
  readonly reach: number;
  readonly bend: number;
  readonly step: number;
  readonly seed: number;
}

const SIDES = [-1, 1] as const;

const at = (x: number, y: number): string => `${Math.round(x)} ${Math.round(y)}`;
const fine = (x: number, y: number): string => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** The same numbers for the same seed, on the server and in the browser. */
function dice(seed: number): Dice {
  let state = seed * 7919;
  return (from, to) => {
    state = (state * 48271) % 2147483647;
    return from + (to - from) * (state / 2147483647);
  };
}

/** A flat seaweed: every end splits in two. */
function weed({ from, length, width, forks, wide, seed }: WeedShape): Stroke[] {
  const roll = dice(seed);
  const paths = Array.from({ length: forks }, () => '');

  const grow = ([x, y, angle]: Start, size: number, level: number): void => {
    if (level === forks) return;
    const way = angle + roll(-0.13, 0.13);
    const [endX, endY] = [x + size * Math.cos(way), y + size * Math.sin(way)];
    const bow = roll(-0.16, 0.16) * size;
    const middle = at((x + endX) / 2 - bow * Math.sin(angle), (y + endY) / 2 + bow * Math.cos(angle));
    paths[level] += `M${at(x, y)}Q${middle} ${at(endX, endY)}`;
    for (const side of SIDES) {
      grow([endX, endY, way + side * wide + roll(-0.12, 0.12)], size * roll(0.8, 0.93), level + 1);
    }
  };

  grow(from, length, 0);
  return paths.map((d, level) => ({ width: Number((width * 0.84 ** level).toFixed(1)), d }));
}

/** A fern: a stem that bends, a leaf at each side of every joint, and leaflets along each. */
function fern({ from, pairs, reach, bend, step, seed }: FernShape): Stroke[] {
  const roll = dice(seed);
  let [x, y, angle] = from;
  let stem = `M${fine(x, y)}`;
  let ribs = '';
  let leaflets = '';

  for (let i = 0; i < pairs; i++) {
    const share = i / pairs;
    const stride = step * (1 - share * 0.55);
    angle += bend * (1 + share);
    x += stride * Math.cos(angle);
    y += stride * Math.sin(angle);
    stem += `L${fine(x, y)}`;

    const length = reach * Math.sin(Math.PI * Math.min(1, 0.16 + share * 0.86)) ** 0.75 * roll(0.95, 1.04);
    if (!(length > 0)) continue;
    for (const side of SIDES) {
      const way = angle + side * (1.12 - share * 0.25);
      const [alongX, alongY] = [Math.cos(way), Math.sin(way)];
      ribs += `M${at(x, y)}L${at(x + length * alongX, y + length * alongY)}`;
      const count = Math.max(3, Math.floor(length / 8.4));
      for (let j = 1; j < count; j++) {
        const part = j / count;
        const size = Math.min(step * 0.5 * (1 - share * 0.5), (1 - part) ** 0.6 * length * 0.13 + 2);
        const [rootX, rootY] = [x + length * part * alongX, y + length * part * alongY];
        const [near, far] = SIDES.map(hand => way + hand * 0.95);
        leaflets += `M${at(rootX + size * Math.cos(near), rootY + size * Math.sin(near))}L${at(rootX, rootY)} ${at(rootX + size * Math.cos(far), rootY + size * Math.sin(far))}`;
      }
    }
  }
  return [
    { width: 3.8, d: leaflets },
    { width: 1.8, d: ribs },
    { width: 4, d: stem },
  ];
}

/** A feather: barbs that lean to the tip, with a gap in them here and there. */
function feather({ from, barbs, reach, bend, step, seed }: FeatherShape): Stroke[] {
  const roll = dice(seed);
  let [x, y, angle] = from;
  let stem = `M${fine(x, y)}`;
  let vane = '';

  for (let i = 0; i < barbs; i++) {
    const share = i / barbs;
    angle += bend;
    x += step * Math.cos(angle);
    y += step * Math.sin(angle);
    stem += `L${fine(x, y)}`;
    if (share < 0.14) continue;

    const length = reach * Math.min(1, (share - 0.1) * 4) * (1 - (Math.max(0, share - 0.55) / 0.45) * 0.82);
    for (const side of SIDES) {
      if ((i + (side > 0 ? 9 : 0)) % 23 < 2) continue;
      const way = angle + side * (0.92 - share * 0.35) + roll(-0.03, 0.03);
      const size = length * (side > 0 ? 0.72 : 1);
      const curl = way - side * 0.4;
      const [bowX, bowY] = [Math.cos(way + side * 0.12), Math.sin(way + side * 0.12)];
      const tip = fine(x + size * Math.cos(way) + 7 * Math.cos(curl), y + size * Math.sin(way) + 7 * Math.sin(curl));
      vane += `M${fine(x, y)}Q${fine(x + size * 0.55 * bowX, y + size * 0.55 * bowY)} ${tip}`;
    }
  }
  return [
    { width: 2.1, d: vane },
    { width: 4.6, d: stem },
  ];
}

export type PlantName = 'weed' | 'fern' | 'feather';

export interface Plant {
  readonly name: PlantName;
  readonly strokes: readonly Stroke[];
}

/** The sheet a plant lies on. */
export const PLANT_BOX = '0 0 700 640';

export const plantId = (name: PlantName): string => `ngwr-herkins-${name}`;

export function plant(name: PlantName): Plant {
  switch (name) {
    case 'weed':
      return {
        name,
        strokes: [
          ...weed({ from: [330, 660, -1.98], length: 102, width: 9, forks: 8, wide: 0.3, seed: 24 }),
          ...weed({ from: [336, 660, -1.5], length: 114, width: 10, forks: 8, wide: 0.27, seed: 65 }),
          ...weed({ from: [342, 660, -1.08], length: 96, width: 8.5, forks: 8, wide: 0.3, seed: 105 }),
          ...weed({ from: [640, 650, -1.8], length: 36, width: 3, forks: 7, wide: 0.3, seed: 10 }),
        ],
      };
    case 'fern':
      return {
        name,
        strokes: [
          ...fern({ from: [120, 650, -1.2], pairs: 40, reach: 205, bend: 0.0135, step: 25, seed: 1 }),
          ...fern({ from: [585, 650, -1.72], pairs: 24, reach: 84, bend: 0.018, step: 17, seed: 3 }),
        ],
      };
    case 'feather':
      return {
        name,
        strokes: [
          ...feather({ from: [120, 612, -1], barbs: 150, reach: 128, bend: -0.006, step: 5, seed: 4 }),
          ...feather({ from: [560, 640, -1.72], barbs: 84, reach: 66, bend: 0.004, step: 5, seed: 7 }),
        ],
      };
  }
}

/**
 * The outline of a coat laid on with a wide brush, in per cent of its box: long
 * strokes run out at the sides, short ones above and below.
 */
export function coat(seed: number): readonly (readonly [x: number, y: number])[] {
  const roll = dice(seed);
  const [deep, shallow] = [3.7, 1.5];
  const [rows, columns] = [56, 28];
  const edge = (count: number, depth: number): number[] =>
    Array.from({ length: count }, () => roll(0, 1) ** 1.6 * depth);
  const across = (i: number): number => deep + (i * (100 - 2 * deep)) / columns;
  // A bristle keeps its reach for most of its height, then steps to the next.
  const bristles = (reach: number, i: number): [number, number][] => [
    [reach, ((i + 0.05) * 100) / rows],
    [reach * 0.8, ((i + 0.8) * 100) / rows],
  ];

  return [
    ...edge(columns, shallow).map((y, i): [number, number] => [across(i), y]),
    ...edge(rows, deep)
      .flatMap(bristles)
      .map(([x, y]): [number, number] => [100 - x, y]),
    ...edge(columns, shallow).map((y, i): [number, number] => [100 - across(i), 100 - y]),
    ...edge(rows, deep)
      .flatMap(bristles)
      .map(([x, y]): [number, number] => [x, 100 - y]),
  ];
}
