import { QUALITY } from '#core/generated/quality';

/** One major line: what it needs. The current line is generated, the older ones are copied from each line's last release. */
export interface CompatRow {
  readonly ngwr: string;
  readonly angular: string;
  readonly cdk: string;
  readonly node: string;
}

export const COMPATIBILITY: readonly CompatRow[] = [
  { ngwr: `${QUALITY.version.split('.')[0]}.x`, ...QUALITY.requires },
  { ngwr: '16.x', angular: '^22.3', cdk: '^22.3', node: '22.22+, 24.15+, 26' },
  { ngwr: '15.x', angular: '^22.2', cdk: '^22.2', node: '22.22+, 24.15+, 26' },
  { ngwr: '14.x', angular: '22+', cdk: '22+', node: '22.22+, 24.15+, 26' },
  { ngwr: '7.x to 13.x', angular: '22+', cdk: '22+', node: '24.16+, 26' },
  { ngwr: '6.x', angular: '17+', cdk: '17+', node: '24+' },
  { ngwr: '5.x', angular: '17+', cdk: '17+', node: '20+' },
];
