/** The sheet the day is drawn on, and the field inside it. */
const FIELD = { left: 74, right: 1286, top: 30, bottom: 372 };
const OPENS = 8 * 60;
const CLOSES = 22 * 60;
const HALVES = (CLOSES - OPENS) / 30;

/** Where the couriers call, with the kilometres from the depot. */
const STOPS = [
  { name: 'Depot', km: 0 },
  { name: 'Sairan', km: 2.6 },
  { name: 'Abay', km: 5.4 },
  { name: 'Dostyk', km: 8 },
  { name: 'Samal', km: 9.8 },
  { name: 'Medeu', km: 14.2 },
];

/**
 * A day of couriers, made up for this page. In minutes from midnight: out of the
 * depot, then in and out at each stop on the way, then back.
 */
const RIDES: readonly (readonly number[])[] = [
  [483, 492, 499, 508, 521, 530, 538, 568],
  [510, 520, 520, 531, 540, 549, 557, 563, 563, 577, 584, 634],
  [534, 544, 552, 561, 574, 594],
  [564, 574, 574, 583, 583, 592, 603, 610, 615, 649],
  [597, 606, 606, 614, 621, 630, 630, 637, 642, 656, 661, 715],
  [624, 634, 642, 652],
  [648, 658, 670, 680, 680, 690, 702, 734],
  [681, 689, 694, 704, 712, 722, 728, 734, 746, 764, 769, 820],
  [720, 730, 735, 746, 759, 769, 769, 775, 788, 821],
  [756, 766, 773, 782, 789, 810],
  [783, 792, 804, 815, 824, 832, 884, 891, 891, 907, 914, 959],
  [816, 826, 836, 847, 847, 856, 861, 890],
  [852, 862, 873, 882, 889, 898, 904, 910, 923, 960],
  [885, 895, 906, 916, 916, 925, 925, 931, 936, 951, 956, 1007],
  [921, 930, 938, 946],
  [948, 958, 964, 973, 973, 982, 982, 989, 998, 1032],
  [981, 991, 1000, 1010, 1019, 1028, 1034, 1046, 1051, 1079, 1091, 1190],
  [1017, 1027, 1039, 1057, 1057, 1074, 1080, 1139],
  [1050, 1068, 1075, 1095, 1108, 1127, 1131, 1145, 1155, 1228],
  [1086, 1105, 1105, 1124, 1130, 1169],
  [1116, 1133, 1144, 1165, 1170, 1179, 1191, 1222],
];

const x = (minute: number): number => FIELD.left + ((minute - OPENS) / (CLOSES - OPENS)) * (FIELD.right - FIELD.left);

const y = (km: number): number => FIELD.top + (km / 14.2) * (FIELD.bottom - FIELD.top);

const clock = (minute: number): string => `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}`;

/** The stop of every entry of a ride: 0, 1, 1, 2, 2, 0. */
const stopAt = (ride: readonly number[], index: number): number =>
  index === ride.length - 1 ? 0 : Math.ceil(index / 2);

export interface Ride {
  readonly number: number;
  readonly path: string;
  /** The day of this courier in words. */
  readonly story: string;
}

export const rides: readonly Ride[] = RIDES.map((ride, i) => {
  const number = i + 1;
  const farthest = STOPS[ride.length / 2 - 1].name;
  const stood = ride.reduce((sum, minute, at) => (at && at % 2 === 0 ? sum + minute - ride[at - 1] : sum), 0);
  return {
    number,
    path: `M${ride.map((minute, at) => `${x(minute).toFixed(1)} ${y(STOPS[stopAt(ride, at)].km).toFixed(1)}`).join('L')}`,
    story: `Courier ${number} left at ${clock(ride[0])}, went as far as ${farthest} and was back at ${clock(ride[ride.length - 1])}. Stood for ${stood} minutes.`,
  };
});

/** The one who waited at a door for most of an hour, and where to say so. */
export const late = { number: 11, x: x(858), y: y(8) + 20 };

export const stops = STOPS.map(({ name, km }) => ({ name, y: y(km) }));

/** A rule for every hour, and a dotted one between. */
export const rules = Array.from({ length: HALVES + 1 }, (_, i) => ({ x: x(OPENS + i * 30), half: i % 2 === 1 }));

export const hours = Array.from({ length: HALVES / 4 + 1 }, (_, i) => {
  const minute = OPENS + i * 120;
  return {
    label: minute / 60,
    x: x(minute),
    anchor: minute === OPENS ? 'start' : minute === CLOSES ? 'end' : 'middle',
  };
});

export const field = FIELD;
