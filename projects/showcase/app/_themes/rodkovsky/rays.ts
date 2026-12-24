const RAYS = 24;
const REACH = 1300;

/** Rays from the middle of a square of 1800, as wide as the gaps between them. */
export function drawRays(): string {
  const at = (turn: number): string => {
    const angle = turn * 2 * Math.PI;
    return `${(900 + REACH * Math.cos(angle)).toFixed(1)} ${(900 + REACH * Math.sin(angle)).toFixed(1)}`;
  };
  return Array.from({ length: RAYS }, (_, i) => `M900 900L${at(i / RAYS)}L${at((i + 0.5) / RAYS)}Z`).join('');
}
