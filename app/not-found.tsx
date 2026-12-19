import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Página não encontrada',
};

export default function NotFound() {
  return (
    <main className="page" style={{ display: 'grid', alignContent: 'center', minBlockSize: '100svh' }}>
      <div
        className="surface"
        style={{ display: 'grid', justifyItems: 'center', gap: 'var(--space-4)', padding: 'var(--space-6) var(--space-5)', textAlign: 'center' }}
      >
        <p aria-hidden="true" style={{ fontSize: 'var(--step-4)', fontWeight: 700, color: 'var(--gold-text)', lineHeight: 1 }}>
          404
        </p>
        <h1>Página não encontrada</h1>
        <p>Esta página se perdeu na neve. Volte para a sua cartela e continue no jogo.</p>
        <Link href="/" className="btn btn-primary">
          Voltar para a cartela
        </Link>
      </div>
    </main>
  );
}
