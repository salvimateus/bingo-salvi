export const TAU = Math.PI * 2;

export const wrapPi = (a: number): number => a - TAU * Math.round(a / TAU);

/** World-fixed gate window; half-open so exactly `gateSegments` segments are out at any angle. */
export function isInGateWindow(
  i: number,
  cageAngle: number,
  count: number,
  gateSegments = 1,
  gateAngle = Math.PI / 2,
): boolean {
  const pitch = TAU / count;
  const half = (gateSegments * pitch) / 2;
  const d = wrapPi(cageAngle + (i + 0.5) * pitch - gateAngle);
  return d >= -half && d < half;
}
