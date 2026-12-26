import { BellIcon } from '@/components/ui/BellIcon';
import { GridSkeleton } from './GridSkeleton';
import { PLAYER_MESSAGES } from './messages';
import styles from './FaceDownCard.module.css';

/** The card before the player asks for one: face down, with the button that deals it. */
export function FaceDownCard({ onDeal }: { onDeal: () => void }) {
  return (
    <div className={styles.root}>
      <GridSkeleton variant="face-down" />
      <button type="button" className={`btn btn-primary ${styles.deal}`} onClick={onDeal}>
        <BellIcon className={styles.bell} />
        {PLAYER_MESSAGES.dealButton}
      </button>
    </div>
  );
}
