type Status = 'On time' | 'Delayed' | 'Cancelled';

interface Flight {
  readonly time: string;
  readonly city: string;
  readonly gate: string;
  readonly status: Status;
}

/** A day of departures. After the last one the board starts over. */
const FLIGHTS: readonly Flight[] = [
  { time: '14:05', city: 'Astana', gate: 'B17', status: 'On time' },
  { time: '14:20', city: 'Shymkent', gate: 'C04', status: 'On time' },
  { time: '14:45', city: 'Karaganda', gate: 'D02', status: 'Delayed' },
  { time: '15:10', city: 'Aktobe', gate: 'A11', status: 'On time' },
  { time: '15:30', city: 'Atyrau', gate: 'B09', status: 'Cancelled' },
  { time: '15:55', city: 'Taraz', gate: 'C12', status: 'On time' },
  { time: '16:10', city: 'Pavlodar', gate: 'A03', status: 'On time' },
  { time: '16:35', city: 'Semey', gate: 'D08', status: 'Delayed' },
  { time: '16:50', city: 'Kostanay', gate: 'B14', status: 'On time' },
  { time: '17:15', city: 'Oral', gate: 'C02', status: 'On time' },
];

// Each drum turns one way and starts over after its last sign.
const LETTERS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';

/** `count` flights from the `first` one of the day. */
function flightsFrom(first: number, count: number): readonly Flight[] {
  return Array.from({ length: count }, (_, i) => FLIGHTS[(first + i) % FLIGHTS.length]);
}

/** The sign a cell shows `turns` after it left `from` for `to`. */
function turned(from: string, to: string, turns: number): string {
  if (from === to || turns <= 0) return from;
  const drum = DIGITS.includes(from) && DIGITS.includes(to) ? DIGITS : LETTERS;
  const start = drum.indexOf(from);
  const whole = (drum.indexOf(to) - start + drum.length) % drum.length;
  return drum[(start + Math.min(turns, whole)) % drum.length];
}

export { flightsFrom, turned };
