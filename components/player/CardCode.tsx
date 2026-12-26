import { useId, type Ref } from 'react';
import { PLAYER_MESSAGES } from './messages';
import styles from './CardCode.module.css';

export interface CardCodeProps {
  /** `undefined` before hydration, `null` with no card yet. Both keep the size of the code. */
  code: string | null | undefined;
  /** The code was just dealt: it enters with a pop. */
  pop?: boolean;
  /** The section takes the focus after a deal, so a screen reader reads the code. */
  ref?: Ref<HTMLElement>;
}

export function CardCode({ code, pop = false, ref }: CardCodeProps) {
  const labelId = useId();
  const codeId = useId();

  return (
    <section
      ref={ref}
      className={styles.root}
      tabIndex={-1}
      aria-labelledby={`${labelId} ${codeId}`}
      aria-busy={code === undefined || undefined}
    >
      <h2 id={labelId} className={styles.label}>
        {PLAYER_MESSAGES.codeLabel}
      </h2>
      <p id={codeId} className={styles.code}>
        {code === undefined ? (
          <>
            <span className={styles.placeholder} aria-hidden="true" />
            <span className="visually-hidden">{PLAYER_MESSAGES.codeLoading}</span>
          </>
        ) : code === null ? (
          <>
            <span className={styles.empty} aria-hidden="true">
              ?????
            </span>
            <span className="visually-hidden">{PLAYER_MESSAGES.codeEmpty}</span>
          </>
        ) : (
          <>
            <span key={code} className={pop ? styles.pop : undefined} aria-hidden="true">
              {code}
            </span>
            {/* Spaced characters make a screen reader spell the code. */}
            <span className="visually-hidden">{[...code].join(' ')}</span>
          </>
        )}
      </p>
    </section>
  );
}
