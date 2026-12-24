/** Where a line is, and the way it goes there, in radians. */
type Point = readonly [x: number, y: number, angle: number];
type Side = 1 | -1;

interface Petal {
  readonly outline: string;
  readonly folds: string;
}

const TURN = Math.PI * 2;

const at = (x: number, y: number): string => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** The same numbers for the same seed, on the server and in the browser. */
function dice(seed: number): (from: number, to: number) => number {
  let state = seed * 7919;
  return (from, to) => {
    state = (state * 48271) % 2147483647;
    return from + (to - from) * (state / 2147483647);
  };
}

/** Turns a point given along a direction and across it into one on the sheet. */
const frame =
  (x: number, y: number, angle: number) =>
  (along: number, across: number): string =>
    at(x + Math.cos(angle) * along - Math.sin(angle) * across, y + Math.sin(angle) * along + Math.cos(angle) * across);

const dot = (x: number, y: number, r: number): string =>
  `M${at(x - r, y)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0Z`;

/** A line whose curvature grows from `root` to `tip`, so it ends in a curl. */
function walk([x0, y0, a0]: Point, length: number, root: number, tip: number, late: number): Point[] {
  // Fine enough for the curl of the shortest twig.
  const count = Math.max(30, Math.floor(length / 3));
  const step = length / count;
  const points: Point[] = [[x0, y0, a0]];
  let [x, y, angle] = [x0, y0, a0];
  for (let i = 0; i < count; i++) {
    angle += (root + (tip - root) * (i / count) ** late) * step;
    x += Math.cos(angle) * step;
    y += Math.sin(angle) * step;
    points.push([x, y, angle]);
  }
  return points;
}

/** The outline of a stem that thins along the way, like the stroke of a loaded brush. */
function ribbon(points: readonly Point[], width: number): string {
  const left: string[] = [];
  const right: string[] = [];
  points.forEach(([x, y, angle], i) => {
    if (i % 2) return;
    const share = i / (points.length - 1);
    const half = ((width * (1 - share) ** 0.85 + 1.1) / 2) * Math.min(1, 0.25 + share * 9);
    left.push(at(x - Math.sin(angle) * half, y + Math.cos(angle) * half));
    right.unshift(at(x + Math.sin(angle) * half, y - Math.cos(angle) * half));
  });
  return `M${[...left, ...right].join('L')}Z`;
}

/** A hairline beside a stem, for a share of its way. */
function beside(points: readonly Point[], off: number, from: number, to: number): string {
  const part = points.slice(Math.floor(from * points.length), Math.floor(to * points.length));
  return `M${part
    .filter((_, i) => i % 3 === 0)
    .map(([x, y, angle]) => at(x - Math.sin(angle) * off, y + Math.cos(angle) * off))
    .join('L')}`;
}

function blade([x, y, angle]: Point, length: number, width: number, bend: number): { outline: string; vein: string } {
  const put = frame(x, y, angle);
  const root = put(0, 0);
  return {
    outline: `M${root}C${put(length * 0.2, -width)} ${put(length * 0.75, -width * 0.8 + length * bend * 0.4)} ${put(length, length * bend)}C${put(length * 0.85, width * 0.5 + length * bend)} ${put(length * 0.3, width * 0.9)} ${root}Z`,
    vein: `M${root}Q${put(length * 0.5, length * bend * 0.25)} ${put(length * 0.9, length * bend * 0.82)}`,
  };
}

/** A tendril with its twigs and leaves, a path to each material. */
export interface Vine {
  readonly stems: string;
  readonly buds: string;
  readonly lines: string;
  readonly leaves: string;
  readonly veins: string;
}

export interface VineShape {
  readonly from: Point;
  readonly length: number;
  /** The side it curls to. */
  readonly side: Side;
  readonly width: number;
  readonly seed: number;
  /** Curvature at the root and, times the usual one, at the tip. */
  readonly root?: number;
  readonly curl?: number;
  /** How late the curl comes. */
  readonly late?: number;
  /** The length of its twigs, times the usual one. */
  readonly twigs?: number;
  /** Two twigs in place of five, and no leaves. */
  readonly bare?: boolean;
}

export interface Leaf {
  readonly outline: string;
  readonly ribs: string;
}

/** A camellia seen from above: broad petals in two rounds and a brush of stamens. */
export interface Camellia {
  readonly origin: string;
  readonly outer: readonly Petal[];
  readonly inner: readonly Petal[];
  readonly stamens: string;
  readonly pollen: string;
  readonly eye: string;
}

export function vine({
  from,
  length,
  side,
  width,
  seed,
  root,
  curl = 1,
  late = 3.1,
  twigs = 1,
  bare = false,
}: VineShape): Vine {
  const roll = dice(seed);
  const stems: string[] = [];
  const buds: string[] = [];
  const lines: string[] = [];
  const leaves: string[] = [];
  const veins: string[] = [];

  const grow = (start: Point, size: number, turn: Side, thick: number, depth: number, first: number): void => {
    const tip = (turn * (depth ? 1.15 : curl) * roll(9, 11)) / Math.sqrt(size) / 10;
    const points = walk(start, size, first, tip, depth ? 2 : late);
    const [x, y] = points[points.length - 1];
    stems.push(ribbon(points, thick));
    buds.push(dot(x, y, Math.max(2.4, thick * 0.62)));
    if (depth === 0) lines.push(beside(points, -turn * 7, 0.02, 0.8), beside(points, -turn * 11, 0.02, 0.8));
    if (depth === 1) lines.push(beside(points, -turn * 5, 0.1, 0.72));
    if (depth === 2) return;

    (depth ? [0.24, 0.5] : [0.13, 0.27, 0.41, 0.55, 0.68]).forEach((share, i) => {
      const [px, py, angle] = points[Math.floor(share * points.length)];
      const other: Side = i % 2 ? turn : turn === 1 ? -1 : 1;
      const size2 = size * (depth ? roll(0.42, 0.54) : roll(0.24, 0.33) * twigs) * (1 - share * 0.3);
      grow([px, py, angle + other * roll(0.35, 0.6)], size2, other, thick * 0.66, depth + 1, other * roll(4e-4, 11e-4));
      if (depth) return;
      const leaf = blade(
        [px, py, angle - other * roll(0.5, 0.8)],
        roll(44, 62) * (1 - share * 0.3),
        roll(11, 15),
        -other * 0.2
      );
      leaves.push(leaf.outline);
      veins.push(leaf.vein);
    });
  };

  grow(from, length, side, width, bare ? 1 : 0, root ?? side * roll(4e-4, 11e-4));
  return {
    stems: stems.join(''),
    buds: buds.join(''),
    lines: lines.join(''),
    leaves: leaves.join(''),
    veins: veins.join(''),
  };
}

/** One of the broad leaves a flower lies on. */
export function leaf(from: Point, length: number, width: number): Leaf {
  const { outline, vein } = blade(from, length, width, 0.1);
  const put = frame(...from);
  const ribs = [0.2, 0.32, 0.44, 0.56, 0.68, 0.78].flatMap(share =>
    [-1, 1].map(hand => {
      const bend = length * 0.1 * share * share;
      const reach = bend + hand * width * (0.62 - Math.abs(share - 0.42) * 0.75);
      return `M${put(length * share, bend)}L${put(length * (share + 0.13), reach)}`;
    })
  );
  return { outline, ribs: vein + ribs.join('') };
}

export function camellia(x: number, y: number, r: number, turn: number, seed: number): Camellia {
  const roll = dice(seed);

  const petal = (angle: number, l: number, w: number): Petal => {
    const put = frame(x, y, angle);
    const folds = [-0.62, -0.34, 0, 0.34, 0.62].map(
      k =>
        `M${put(l * 0.36, w * k * 0.5)}Q${put(l * 0.62, w * k * 0.95)} ${put(l * (0.88 - Math.abs(k) * 0.12), w * k)}`
    );
    // Notched at the edge.
    const edge = [
      `M${put(0, 0)}C${put(l * 0.1, -w * 0.8)} ${put(l * 0.62, -w * 1.18)} ${put(l * 0.96, -w * 0.5)}`,
      `C${put(l * 1.06, -w * 0.28)} ${put(l * 1.04, -w * 0.08)} ${put(l * 0.965, 0)}`,
      `C${put(l * 1.05, w * 0.1)} ${put(l * 1.06, w * 0.3)} ${put(l * 0.95, w * 0.52)}`,
      `C${put(l * 0.6, w * 1.18)} ${put(l * 0.1, w * 0.8)} ${put(0, 0)}Z`,
    ];
    return { outline: edge.join(''), folds: folds.join('') };
  };

  const round = (count: number, l: number, w: number, first: number): Petal[] =>
    Array.from({ length: count }, (_, i) => petal(first + (i * TURN) / count + roll(-0.05, 0.05), l, w));

  const threads = Array.from({ length: 26 }, (_, i) => {
    const angle = (i * TURN) / 26 + roll(-0.05, 0.05);
    const reach = r * roll(0.25, 0.33);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return {
      line: `M${at(x + cos * r * 0.07, y + sin * r * 0.07)}L${at(x + cos * reach, y + sin * reach)}`,
      tip: dot(x + cos * reach, y + sin * reach, r * 0.027),
    };
  });

  return {
    origin: `${x}px ${y}px`,
    outer: round(6, r, r * 0.56, turn),
    inner: round(5, r * 0.7, r * 0.42, turn + 0.5),
    stamens: threads.map(thread => thread.line).join(''),
    pollen: threads.map(thread => thread.tip).join(''),
    eye: dot(x, y, r * 0.1),
  };
}
