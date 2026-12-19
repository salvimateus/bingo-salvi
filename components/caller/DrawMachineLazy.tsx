'use client';

import dynamic from 'next/dynamic';
import type { DrawMachineProps } from './DrawMachine';
import styles from './DrawMachine.module.css';

export const DrawMachineLazy = dynamic<DrawMachineProps>(
  () => import('./DrawMachine').then((m) => m.DrawMachine),
  {
    ssr: false,
    loading: () => <div className={`${styles.stage} ${styles.skeleton}`} role="status" aria-label="Carregando o globo" />,
  },
);
