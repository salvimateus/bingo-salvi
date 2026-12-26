import { BellIcon } from '@/components/ui/BellIcon';
import { PLAYER_MESSAGES } from './messages';
import styles from './WinBanner.module.css';

/** `idle` is the state before hydration: the strip keeps its height with no text. `start` has no card yet. */
export type BannerStatus = 'idle' | 'start' | 'hint' | 'line' | 'full';

const TEXT: Record<BannerStatus, string> = {
  idle: '',
  start: PLAYER_MESSAGES.bannerStart,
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
          {win && <BellIcon className={styles.bell} />}
          <span>{TEXT[status]}</span>
          {win && <BellIcon className={styles.bell} />}
        </p>
      )}
    </div>
  );
}
