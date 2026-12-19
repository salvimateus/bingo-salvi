import { PLAYER_MESSAGES } from './messages';
import styles from './WinBanner.module.css';

/** `idle` is the state before hydration: the strip keeps its height with no text. */
export type BannerStatus = 'idle' | 'hint' | 'line' | 'full';

const TEXT: Record<BannerStatus, string> = {
  idle: '',
  hint: PLAYER_MESSAGES.bannerHint,
  line: PLAYER_MESSAGES.bannerLine,
  full: PLAYER_MESSAGES.bannerFull,
};

export function WinBanner({ status }: { status: BannerStatus }) {
  const win = status === 'line' || status === 'full';
  return (
    <div className={styles.banner} data-status={status} aria-live="polite" aria-atomic="true">
      {status !== 'idle' && (
        // The key restarts the entry animation at each change of status.
        <p key={status} className={styles.text}>
          {win && (
            <span className={styles.star} aria-hidden="true">
              ★
            </span>
          )}
          <span>{TEXT[status]}</span>
          {win && (
            <span className={styles.star} aria-hidden="true">
              ★
            </span>
          )}
        </p>
      )}
    </div>
  );
}
