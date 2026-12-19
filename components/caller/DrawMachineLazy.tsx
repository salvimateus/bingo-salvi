'use client';

import dynamic from 'next/dynamic';
import type { DrawMachineProps } from './DrawMachine';
import styles from './DrawMachine.module.css';
import { CALLER_MESSAGES } from './messages';

export const DrawMachineLazy = dynamic<DrawMachineProps>(
  () => import('./DrawMachine').then((m) => m.DrawMachine),
  {
    ssr: false,
    loading: () => (
      <div className={styles.root} role="status" aria-label={CALLER_MESSAGES.machine.loading}>
        <div className={`${styles.stage} ${styles.skeleton}`} />
      </div>
    ),
  },
);
