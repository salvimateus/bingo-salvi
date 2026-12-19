import styles from './SnowBank.module.css';

export function SnowBank() {
  return (
    <div className={styles.bank} aria-hidden="true">
      <svg className={styles.svg} viewBox="0 0 400 48" preserveAspectRatio="none" focusable="false">
        <path
          className={styles.back}
          d="M0 30 C 30 16 60 18 90 26 S 150 12 190 22 S 260 10 300 20 S 370 14 400 22 V 48 H 0 Z"
        />
        <path
          className={styles.front}
          d="M0 38 C 25 28 55 26 85 34 S 140 24 175 32 S 240 22 280 31 S 350 26 400 33 V 48 H 0 Z"
        />
      </svg>
    </div>
  );
}
