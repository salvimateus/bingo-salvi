// globals.css first: it declares the cascade layer order before any CSS module.
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';
import { Fredoka, Mountains_of_Christmas } from 'next/font/google';
import type { ReactNode } from 'react';
import { SnowBank } from '@/components/ui/SnowBank';
import { Snowfall } from '@/components/ui/Snowfall';

const fredoka = Fredoka({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-ui',
});

const mountains = Mountains_of_Christmas({
  subsets: ['latin'],
  weight: '700',
  display: 'swap',
  variable: '--font-title',
});

export const metadata: Metadata = {
  title: { template: '%s | Bingo de Natal', default: 'Bingo de Natal' },
  description: 'Bingo de Natal da família: cartela no celular e sorteio com globo de bolinhas.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6eec9' },
    { media: '(prefers-color-scheme: dark)', color: '#12241a' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${fredoka.variable} ${mountains.variable}`}>
      <body>
        <Snowfall />
        {children}
        <SnowBank />
        <Analytics />
      </body>
    </html>
  );
}
