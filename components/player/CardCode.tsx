import { PLAYER_MESSAGES } from './messages';
import styles from './CardCode.module.css';

export interface CardCodeProps {
  /** `null` before hydration: a placeholder of the same size. */
  code: string | null;
}

export function CardCode({ code }: CardCodeProps) {
  return (
    <section className={styles.root} aria-busy={code === null || undefined}>
      <h2 className={styles.label}>{PLAYER_MESSAGES.codeLabel}</h2>
      <p className={styles.code}>
        {code === null ? (
          <>
            <span className={styles.placeholder} aria-hidden="true" />
            <span className="visually-hidden">{PLAYER_MESSAGES.codeLoading}</span>
          </>
        ) : (
          <>
            <span aria-hidden="true">{code}</span>
            {/* Spaced characters make a screen reader spell the code. */}
            <span className="visually-hidden">{[...code].join(' ')}</span>
          </>
        )}
      </p>
    </section>
  );
}
