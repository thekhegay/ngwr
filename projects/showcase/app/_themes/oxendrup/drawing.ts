type Paint = 'first' | 'second' | 'heart' | 'seed' | 'vein' | 'stem' | 'twig' | 'thread' | 'spoke';

const TURN = Math.PI * 2;
/** The angle between a seed and the next one, in radians. */
const GOLDEN = 2.399963;

const { cos, sin, sqrt } = Math;

const at = (x: number, y: number): string => `${+x.toFixed(1)} ${+y.toFixed(1)}`;
const degrees = (radians: number): number => +((radians * 360) / TURN).toFixed(1);
const rotate = (share: number): string => `rotate(${+(share * 360).toFixed(1)})`;
const times = <T>(count: number, make: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));

const dot = (x: number, y: number, r: number): string => {
  const radius = +r.toFixed(1);
  return `M${at(x - radius, y)}a${radius} ${radius} 0 1 0 ${at(2 * radius, 0)}a${radius} ${radius} 0 1 0 ${at(-2 * radius, 0)}Z`;
};

/** A smooth line through points that also say which way it goes there. */
function curve(points: readonly (readonly [x: number, y: number, dx: number, dy: number])[]): string {
  const [[x0, y0, dx0, dy0], ...rest] = points;
  const ends = rest.map(([x, y, dx, dy]) => `${at(x - dx / 3, y - dy / 3)} ${at(x, y)}`);
  return `M${at(x0, y0)}C${at(x0 + dx0 / 3, y0 + dy0 / 3)} ${ends[0]}S${ends.slice(1).join(' ')}`;
}

interface PetalShape {
  readonly from: number;
  readonly to: number;
  readonly width: number;
  /** Where it is broadest, as a share of its length. */
  readonly tip?: number;
  /** How many veins stand on each side of the middle one. */
  readonly veins?: number;
}

function petal({ from, to, width, tip = 0.62, veins = 1 }: PetalShape): { outline: string; lines: string } {
  const long = to - from;
  const [root, broad] = [-from - long * 0.25, -from - long * tip];
  const lines = times(veins * 2 + 1, i => i - veins).map(
    side =>
      `M${at(side * width * 0.22, -from - 6)}Q${at(side * width * 0.5, -(from + to) / 2)} ${at(side * width * 0.16, -to + long * 0.16)}`
  );
  return {
    outline: `M0 ${-from}C${at(width, root)} ${at(width * 1.05, broad)} 0 ${-to}C${at(-width * 1.05, broad)} ${at(-width, root)} 0 ${-from}Z`,
    lines: lines.join(''),
  };
}

/** A round of petals, each over the one before it. */
function round(count: number, first: number, paint: Paint, shape: PetalShape): BloomPart[] {
  const { outline, lines } = petal(shape);
  return times(count, i => rotate((i + first) / count)).flatMap(transform => [
    { paint, d: outline, transform },
    { paint: 'vein' as const, d: lines, transform },
  ]);
}

/** Seeds in a spiral, growing towards the edge. */
const seeds = (count: number, spread: number, r: number, growth: number): string =>
  times(count - 1, i => i + 1)
    .map(i => {
      const reach = spread * sqrt(i);
      return dot(reach * cos(i * GOLDEN), reach * sin(i * GOLDEN), r + (growth * i) / count);
    })
    .join('');

function dill(): BloomPart[] {
  const stems: string[] = [];
  const twigs: string[] = [];
  const grains: [string[], string[]] = [[], []];
  for (let i = 0; i < 13; i++) {
    const angle = (i * TURN) / 13;
    const [x, y] = [128 * cos(angle), 128 * sin(angle)];
    stems.push(`M0 0Q${at(x * 0.5 - y * 0.1, y * 0.5 + x * 0.1)} ${at(x, y)}`);
    for (let j = 0; j < 11; j++) {
      const way = angle + (j - 5) * 0.27;
      const [u, v] = [x + 58 * cos(way), y + 58 * sin(way)];
      twigs.push(`M${at(x, y)}L${at(u, v)}`);
      grains[j % 2].push(dot(u, v, 8.5));
    }
  }
  const near = times(9, i => dot(44 * cos((i * TURN) / 9), 44 * sin((i * TURN) / 9), 7));
  return [
    { paint: 'stem', d: stems.join('') },
    { paint: 'twig', d: twigs.join('') },
    { paint: 'first', d: grains[1].join('') },
    { paint: 'second', d: [...grains[0], ...near].join('') },
    { paint: 'heart', d: dot(0, 0, 13) },
  ];
}

function cornflower(): BloomPart[] {
  const outer = 'M0-58-34-160-25-188-14-166-9-198 0-170 9-198 14-166 25-188 34-160Z';
  const inner = 'M0-40-30-160-22-188-12-166-7-194 0-168 7-194 12-166 22-188 30-160Z';
  const lines = 'M0-64V-166M-5-70-18-164M5-70 18-164';
  return [
    ...times(12, i => rotate(i / 12)).flatMap((transform): BloomPart[] => [
      { paint: 'first', d: outer, transform },
      { paint: 'vein', d: lines, transform },
    ]),
    ...times(12, (i): BloomPart => ({ paint: 'second', d: inner, transform: `${rotate((i + 0.5) / 12)} scale(0.66)` })),
    { paint: 'heart', d: seeds(60, 6.4, 3.4, 1.5) },
  ];
}

function poppy(): BloomPart[] {
  const leaf = (paint: Paint, first: number, width: number, height: number): BloomPart[] => {
    const shoulder = +(width * 0.62).toFixed(1);
    const [top, crest, notch] = [height + 34, height + 62, height + 52];
    const outline = `M0-10C-60-44-${width}-${height}-${shoulder}-${top}C-40-${crest}-22-${height + 40} 0-${notch}C22-${height + 40} 40-${crest} ${shoulder}-${top}C${width}-${height} 60-44 0-10Z`;
    const lines = times(9, i => i - 4).map(side => `M0-30Q${at(side * 16, -height * 0.7)} ${side * 23}-${height + 22}`);
    return times(4, i => rotate((i + first) / 4)).flatMap(transform => [
      { paint, d: outline, transform },
      { paint: 'vein' as const, d: lines.join(''), transform },
    ]);
  };
  const threads = times(40, i => {
    const angle = (i * TURN) / 40;
    const reach = 62 + (i % 3) * 9;
    const [x, y] = [sin(angle), -cos(angle)];
    return {
      line: `M${at(x * 26, y * 26)}L${at(x * reach, y * reach)}`,
      tip: dot(x * (reach + 2), y * (reach + 2), 4),
    };
  });
  const spokes = times(9, i => `M0 0L${at(24 * sin((i * TURN) / 9), -24 * cos((i * TURN) / 9))}`);
  return [
    ...leaf('second', 0.5, 138, 140),
    ...leaf('first', 0, 128, 122),
    { paint: 'thread', d: threads.map(thread => thread.line).join('') },
    { paint: 'heart', d: threads.map(thread => thread.tip).join('') + dot(0, 0, 28) },
    { paint: 'spoke', d: spokes.join('') },
  ];
}

/** A pine cone seen from its foot: scales in a spiral, the small ones on top. */
function cone(): BloomPart[] {
  const paints: readonly Paint[] = ['first', 'second', 'first', 'heart'];
  const scales = times(118, i => 118 - i).flatMap((i): BloomPart[] => {
    const reach = 15.8 * sqrt(i);
    const size = 11 + reach * 0.115;
    const transform = `rotate(${degrees((i * GOLDEN) % TURN)}) translate(${at(0, -reach)})`;
    const [side, long] = [+(size * 0.92).toFixed(1), +size.toFixed(1)];
    return [
      { paint: paints[i % 4], d: `M0-${long} ${side} 0 0 ${long}-${side} 0Z`, transform },
      { paint: 'vein', d: `M0-${long}V-${(size * 0.1).toFixed(1)}`, transform },
    ];
  });
  return [{ paint: 'second', d: dot(0, 0, 60) }, ...scales];
}

function rudbeckia(): BloomPart[] {
  return [
    ...round(24, 0.5, 'second', { from: 84, to: 198, width: 20 }),
    ...round(24, 0, 'first', { from: 80, to: 184, width: 20 }),
    { paint: 'heart', d: dot(0, 0, 94) },
    { paint: 'seed', d: seeds(230, 5.9, 1.7, 1.6) },
  ];
}

function aster(): BloomPart[] {
  const thin = { tip: 0.8, veins: 0 };
  return [
    ...round(30, 0.5, 'second', { from: 40, to: 198, width: 12, ...thin }),
    ...round(30, 0, 'first', { from: 40, to: 164, width: 12, ...thin }),
    ...round(22, 0.5, 'second', { from: 30, to: 118, width: 11, ...thin }),
    { paint: 'heart', d: seeds(70, 5.2, 3, 1.6) },
  ];
}

const GROWN: Readonly<Record<NoteValue, () => readonly BloomPart[]>> = {
  5: dill,
  10: cornflower,
  25: poppy,
  50: rudbeckia,
  100: cone,
  250: aster,
};

/** What a note of this page can be worth. Each has a flower and colours of its own. */
export type NoteValue = 5 | 10 | 25 | 50 | 100 | 250;

/** One piece of a flower: what it is drawn with, its outline, and how far it is turned around the middle. */
export interface BloomPart {
  readonly paint: Paint;
  readonly d: string;
  readonly transform?: string;
}

export interface WeaveShape {
  readonly width: number;
  readonly height: number;
  readonly threads: number;
  readonly swing: number;
  /** How long its two waves are. */
  readonly near: number;
  readonly far: number;
}

/** A woven ribbon: one line drawn again and again with its phase moved on. */
export function weave({ width, height, threads, swing, near, far }: WeaveShape): string {
  const step = near / 2.2;
  const count = Math.ceil((width + 2 * step) / step);
  return times(threads, thread => {
    const phase = (thread / threads) * Math.PI;
    return curve(
      times(count, i => {
        const x = (i - 1) * step;
        const [a, b] = [x / near + phase, x / far + phase / 2];
        const slope = swing * ((cos(a) * cos(b)) / near - (sin(a) * sin(b)) / far);
        return [x, height / 2 + swing * sin(a) * cos(b), step, slope * step] as const;
      })
    );
  }).join('');
}

/** One thread of the ring around a flower. The ring is `RING_THREADS` of them, turned. */
export const RING_THREADS = 10;
export const RING_THREAD = ((): string => {
  const [middle, swing, lobes, steps] = [92, 26, 10, 80];
  return curve(
    times(steps + 1, i => {
      const angle = (i * TURN) / steps;
      const [r, slope] = [middle + swing * cos(lobes * angle), -swing * lobes * sin(lobes * angle)];
      return [
        r * cos(angle),
        r * sin(angle),
        ((slope * cos(angle) - r * sin(angle)) * TURN) / steps,
        ((slope * sin(angle) + r * cos(angle)) * TURN) / steps,
      ] as const;
    })
  );
})();

export const ringTurn = (thread: number): string => rotate(thread / RING_THREADS / 10);

/** The flower of a note, around 0 0 and 204 units to its edge. */
export const bloom = (value: NoteValue): readonly BloomPart[] => GROWN[value]();
