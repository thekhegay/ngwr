type Side = 'up' | 'down' | 'left' | 'right';

/** A name with the tick that leads to it. */
interface Stop {
  readonly name: string;
  readonly tick: string;
  readonly x: number;
  readonly y: number;
  readonly anchor: 'start' | 'middle' | 'end';
}

/** A ring where two lines meet. The name stands `dx` and `dy` away. */
interface Junction {
  readonly name: string;
  readonly lines: readonly [string, string];
  readonly cx: number;
  readonly cy: number;
  readonly x: number;
  readonly y: number;
  readonly anchor: 'start' | 'end';
}

interface Line {
  readonly name: string;
  readonly color: string;
  readonly path: string;
  readonly stops: readonly Stop[];
}

const TICK = 17;
const NAME: Readonly<Record<Side, readonly [dx: number, dy: number, anchor: Stop['anchor']]>> = {
  up: [0, -25, 'middle'],
  down: [0, 34, 'middle'],
  right: [29, 6, 'start'],
  left: [-29, 6, 'end'],
};

function stop(name: string, x: number, y: number, side: Side): Stop {
  const [dx, dy, anchor] = NAME[side];
  const along = side === 'up' || side === 'left' ? -TICK : TICK;
  const tick = side === 'up' || side === 'down' ? `v${along}` : `h${along}`;
  return { name, tick: `M${x} ${y}${tick}`, x: x + dx, y: y + dy, anchor };
}

function junction(
  name: string,
  lines: Junction['lines'],
  cx: number,
  cy: number,
  dx: number,
  dy: number,
  anchor: Junction['anchor']
): Junction {
  return { name, lines, cx, cy, x: cx + dx, y: cy + dy, anchor };
}

/** The catalog as a diagram, straight or at 45 degrees. Drawn for this page, after no real map. */
export const LINES: readonly Line[] = [
  {
    name: 'Forms',
    color: 'var(--wr-chart-1)',
    path: 'M36 340H1300',
    stops: [
      stop('Button', 110, 340, 'up'),
      stop('Input', 250, 340, 'down'),
      stop('Checkbox', 520, 340, 'down'),
      stop('Slider', 945, 340, 'up'),
      stop('Rating', 1240, 340, 'down'),
    ],
  },
  {
    name: 'Data',
    color: 'var(--wr-chart-3)',
    path: 'M36 130H450L780 460H1060L1140 540H1300',
    stops: [
      stop('Table', 100, 130, 'up'),
      stop('Tree', 200, 130, 'down'),
      stop('List', 300, 130, 'up'),
      stop('Card', 400, 130, 'down'),
      stop('Pagination', 838, 460, 'up'),
      stop('Avatar', 1015, 460, 'up'),
      stop('Timeline', 1245, 540, 'down'),
    ],
  },
  {
    name: 'Navigation',
    color: 'light-dark(#e9ae00, #e3ad24)',
    path: 'M36 540H180L600 120H1010',
    stops: [
      stop('Stepper', 110, 540, 'up'),
      stop('Tabs', 700, 120, 'up'),
      stop('Breadcrumbs', 830, 120, 'down'),
      stop('Anchor', 925, 120, 'up'),
    ],
  },
  {
    name: 'Messages',
    color: 'var(--wr-chart-6)',
    path: 'M1300 120H1080L700 500H400L320 580V640',
    stops: [
      stop('Alert', 1240, 120, 'up'),
      stop('Toast', 1130, 120, 'down'),
      stop('Badge', 640, 500, 'up'),
      stop('Progress', 540, 500, 'down'),
      stop('Spinner', 440, 500, 'up'),
      stop('Empty', 320, 612, 'left'),
    ],
  },
  {
    name: 'Charts',
    color: 'var(--wr-chart-4)',
    path: 'M1010 24V260L1180 430V640',
    stops: [stop('Line', 1010, 60, 'right'), stop('Bar', 1180, 480, 'left'), stop('Gauge', 1180, 600, 'right')],
  },
  {
    name: 'Small parts',
    color: 'light-dark(#4aa3d2, #5fbbe6)',
    path: 'M36 240H700L980 520V640',
    stops: [
      stop('Icon', 90, 240, 'down'),
      stop('Tag', 190, 240, 'up'),
      stop('Keyboard', 300, 240, 'down'),
      stop('Divider', 660, 240, 'up'),
      stop('Theme', 980, 600, 'left'),
    ],
  },
];

export const JUNCTIONS: readonly Junction[] = [
  junction('Select', ['Forms', 'Navigation'], 380, 340, -10, -20, 'end'),
  junction('Menu', ['Data', 'Navigation'], 520, 200, 20, 6, 'start'),
  junction('Dropdown', ['Navigation', 'Small parts'], 480, 240, -18, -14, 'end'),
  junction('Popover', ['Data', 'Small parts'], 560, 240, -16, 26, 'end'),
  junction('Date Picker', ['Forms', 'Data'], 660, 340, 12, -20, 'start'),
  junction('Upload', ['Forms', 'Small parts'], 800, 340, -12, 30, 'end'),
  junction('Dialog', ['Forms', 'Messages'], 860, 340, 16, 28, 'start'),
  junction('Tooltip', ['Data', 'Messages'], 760, 440, -20, 8, 'end'),
  junction('Command', ['Data', 'Small parts'], 920, 460, -14, 30, 'end'),
  junction('Legend', ['Navigation', 'Charts'], 1010, 120, 18, -16, 'start'),
  junction('Pie', ['Messages', 'Charts'], 1010, 190, 18, 6, 'start'),
  junction('Form', ['Forms', 'Charts'], 1090, 340, 16, -16, 'start'),
  junction('Statistic', ['Data', 'Charts'], 1180, 540, 16, -18, 'start'),
];
