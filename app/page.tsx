import type { Metadata } from 'next';
import { PlayerCard } from '@/components/player/PlayerCard';
import { PLAYER_MESSAGES } from '@/components/player/messages';
import { ChristmasLights } from '@/components/ui/ChristmasLights';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: PLAYER_MESSAGES.pageTitle,
  description: PLAYER_MESSAGES.pageDescription,
};

export default function PlayerPage() {
  return (
    <main className={`page ${styles.main}`}>
      <header className={styles.header}>
        <ChristmasLights />
        <h1 className={styles.title}>{PLAYER_MESSAGES.heading}</h1>
      </header>
      <PlayerCard />
    </main>
  );
}
