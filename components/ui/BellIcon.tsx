import styles from './BellIcon.module.css';

export interface BellIconProps {
  className?: string;
}

/**
 * Decorative Christmas bell, 1em square. Theme it with CSS variables on any ancestor:
 * `--bell-body`, `--bell-rim`, `--bell-bow`, `--bell-outline`.
 */
export function BellIcon({ className }: BellIconProps) {
  return (
    <svg
      className={className ? `${styles.bell} ${className}` : styles.bell}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        className={styles.body}
        d="M12 5.6C8.4 5.6 7.2 8.6 7.1 11.8L6.8 15.2C6.6 16.8 5.8 17.6 4.6 18.1H19.4C18.2 17.6 17.4 16.8 17.2 15.2L16.9 11.8C16.8 8.6 15.6 5.6 12 5.6Z"
      />
      <path className={styles.shine} d="M9.6 8.6C8.9 9.5 8.6 10.8 8.5 12.4L8.3 14.6" />
      <rect className={styles.rim} x="3.6" y="17.4" width="16.8" height="2.4" rx="1.2" />
      <circle className={styles.rim} cx="12" cy="21.2" r="1.7" />
      <path className={styles.bow} d="M11.3 5.4L9.3 9.6L10.7 9.1L11.4 10.4L12.3 5.9Z" />
      <path className={styles.bow} d="M12.7 5.4L14.7 9.6L13.3 9.1L12.6 10.4L11.7 5.9Z" />
      <path className={styles.bow} d="M12 5C10 2.6 6.9 2.4 7.1 4.6C7.3 6.6 10.2 6.3 12 5Z" />
      <path className={styles.bow} d="M12 5C14 2.6 17.1 2.4 16.9 4.6C16.7 6.6 13.8 6.3 12 5Z" />
      <circle className={styles.bow} cx="12" cy="5" r="1.5" />
    </svg>
  );
}
