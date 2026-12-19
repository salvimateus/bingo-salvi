import styles from './GridSkeleton.module.css';

const HEADS = 5;
const CELLS = 25;

/** Same geometry as `BingoGrid` (player variant), so hydration does not move the layout. */
export function GridSkeleton() {
  return (
    <div className={styles.wrap} aria-hidden="true">
      <div className={styles.grid}>
        {Array.from({ length: HEADS }, (_, i) => (
          <div key={`h${i}`} className={styles.head} />
        ))}
        {Array.from({ length: CELLS }, (_, i) => (
          <div key={i} className={styles.cell} />
        ))}
      </div>
    </div>
  );
}
