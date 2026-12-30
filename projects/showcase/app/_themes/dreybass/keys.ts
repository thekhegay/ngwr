/** A key of the telephone: what it dials and the letters over it. */
export interface PhoneKey {
  readonly sign: string;
  readonly letters: string;
  /** A name for a sign that is not a digit. */
  readonly name?: string;
}

export const KEYS: readonly PhoneKey[] = [
  { sign: '1', letters: '' },
  { sign: '2', letters: 'ABC' },
  { sign: '3', letters: 'DEF' },
  { sign: '4', letters: 'GHI' },
  { sign: '5', letters: 'JKL' },
  { sign: '6', letters: 'MNO' },
  { sign: '7', letters: 'PRS' },
  { sign: '8', letters: 'TUV' },
  { sign: '9', letters: 'WXY' },
  { sign: '*', letters: '', name: 'Star' },
  { sign: '0', letters: '' },
  { sign: '#', letters: '', name: 'Hash' },
];
