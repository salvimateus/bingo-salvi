import styles from './ChristmasLights.module.css';

const MIN_BULBS = 6;
const MAX_BULBS = 24;
const SAG = 9;

export interface ChristmasLightsProps {
  count?: number;
}

/** Path of the wire: one sagging arc between each pair of bulbs, in a 10-unit-per-bulb viewBox. */
function wirePath(count: number): string {
  let d = 'M 0 2';
  for (let i = 0; i < count; i++) {
    const x = i * 10;
    d += ` Q ${x + 2.5} ${SAG} ${x + 5} ${SAG} Q ${x + 7.5} ${SAG} ${x + 10} 2`;
  }
  return d;
}

export function ChristmasLights({ count = 14 }: ChristmasLightsProps) {
  const bulbs = Math.min(MAX_BULBS, Math.max(MIN_BULBS, Math.round(count)));
  return (
    <div className={styles.lights} aria-hidden="true">
      <svg className={styles.wire} viewBox={`0 0 ${bulbs * 10} 12`} preserveAspectRatio="none" focusable="false">
        <path d={wirePath(bulbs)} vectorEffect="non-scaling-stroke" />
      </svg>
      <ul className={styles.bulbs} role="list">
        {Array.from({ length: bulbs }, (_, i) => (
          <li key={i} className={styles.bulb} />
        ))}
      </ul>
    </div>
  );
}
