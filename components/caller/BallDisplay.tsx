'use client';

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { flushSync } from 'react-dom';
import { burstConfetti } from '@/components/ui/confetti';
import { FX } from '@/components/ui/fx-tune';
import { formatBall } from '@/lib/bingo';
import { vibrate } from '@/lib/haptics';
import { sfx } from '@/lib/sfx';
import { Ball, createBallElement } from './Ball';
import { CALLER_MESSAGES as M } from './messages';
import styles from './BallDisplay.module.css';

export interface FlightOrigin {
  /** Viewport px of the ball center. */
  x: number;
  y: number;
  /** Ball diameter in viewport px. */
  size: number;
}

export interface BallDisplayHandle {
  /** Flies ball `n` from `from` to the display, then calls `onArrive(n)`. Always calls it, also on failure. */
  present(n: number, from: FlightOrigin | null, final: boolean): void;
}

export interface BallDisplayProps {
  /** The newest revealed ball, or null before the first draw. */
  ball: number | null;
  reducedMotion: boolean;
  onArrive(n: number): void;
  ref?: Ref<BallDisplayHandle>;
}

const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const FADE_MS = 200;
const POP_MS = 420;

interface Flight {
  n: number;
  final: boolean;
  el: HTMLElement | null;
  anim: Animation | null;
}

interface Arrival {
  n: number;
  seq: number;
}

function createFlyer(n: number, rect: DOMRect): HTMLElement {
  const el = createBallElement(n, styles.flyer);
  el.style.left = `${rect.left}px`;
  el.style.top = `${rect.top}px`;
  el.style.setProperty('--ball-size', `${rect.width}px`);
  return el;
}

export function BallDisplay({ ball, reducedMotion, onArrive, ref }: BallDisplayProps) {
  const slotRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLElement>(null);
  const flightRef = useRef<Flight | null>(null);
  const onArriveRef = useRef(onArrive);
  const reducedRef = useRef(reducedMotion);
  const animatedSeqRef = useRef(0);
  const [arrival, setArrival] = useState<Arrival | null>(null);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    onArriveRef.current = onArrive;
    reducedRef.current = reducedMotion;
  });

  useImperativeHandle(ref, () => {
    const finish = (flight: Flight, celebrate: boolean) => {
      if (flightRef.current !== flight) return;
      flightRef.current = null;
      const { n, final } = flight;
      // Commit the new display ball before the flyer leaves, so no frame shows the previous ball.
      flushSync(() => {
        setArrival((prev) => ({ n, seq: (prev?.seq ?? 0) + 1 }));
        setAnnouncement(final ? M.display.announceFinal(formatBall(n)) : M.display.announce(formatBall(n)));
        onArriveRef.current(n);
      });
      flight.anim?.cancel();
      flight.el?.remove();
      if (!celebrate) return;
      sfx.bell();
      if (final) sfx.fanfare();
      vibrate(final ? [40, 50, 40, 50, 160] : 20);
      if (reducedRef.current) return;
      const rect = slotRef.current?.getBoundingClientRect();
      if (!rect) return;
      burstConfetti({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        count: final ? FX.confetti.full : FX.confetti.reveal,
        spread: final ? 150 : undefined,
      });
    };

    return {
      present(n, from, final) {
        const previous = flightRef.current;
        if (previous) finish(previous, false);

        const flight: Flight = { n, final, el: null, anim: null };
        flightRef.current = flight;
        const done = () => finish(flight, true);
        const slot = slotRef.current;

        if (reducedRef.current || !from || !slot || typeof document.body.animate !== 'function') {
          // The display fade runs after the commit; finish on the next frame so the caller never waits on a missing element.
          requestAnimationFrame(done);
          return;
        }

        const rect = slot.getBoundingClientRect();
        if (rect.width === 0 || from.size <= 0) {
          requestAnimationFrame(done);
          return;
        }
        const el = createFlyer(n, rect);
        document.body.append(el);
        flight.el = el;
        const dx = from.x - (rect.left + rect.width / 2);
        const dy = from.y - (rect.top + rect.height / 2);
        const scale = from.size / rect.width;
        try {
          const anim = el.animate(
            [{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: 'translate(0, 0) scale(1)' }],
            { duration: FX.flight.ms, easing: SPRING, fill: 'both' },
          );
          flight.anim = anim;
          anim.finished.then(done, done);
        } catch {
          requestAnimationFrame(done);
        }
      },
    };
  }, []);

  useEffect(
    () => () => {
      const flight = flightRef.current;
      flightRef.current = null;
      flight?.anim?.cancel();
      flight?.el?.remove();
    },
    [],
  );

  // Pop (or fade with reduced motion) the display ball once, right after its arrival.
  useEffect(() => {
    const el = ballRef.current;
    if (!arrival || arrival.n !== ball || arrival.seq === animatedSeqRef.current) return;
    animatedSeqRef.current = arrival.seq;
    if (!el || typeof el.animate !== 'function') return;
    const anim = reducedMotion
      ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'cubic-bezier(0, 0, 0.2, 1)' })
      : el.animate([{ transform: 'scale(0.86)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], {
          duration: POP_MS,
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        });
    return () => anim.cancel();
  }, [arrival, ball, reducedMotion]);

  return (
    <section className={`surface ${styles.display}`} aria-label={M.display.label}>
      <div ref={slotRef} className={styles.slot}>
        {ball === null ? (
          <span className={styles.emptyRing} aria-hidden="true" />
        ) : (
          <Ball key={ball} ref={ballRef} n={ball} aria-hidden="true" />
        )}
      </div>
      {ball === null ? (
        <p className={styles.emptyText}>{M.display.empty}</p>
      ) : (
        <p className={styles.caption}>{formatBall(ball)}</p>
      )}
      <p className="visually-hidden" aria-live="assertive" aria-atomic="true">
        {announcement}
      </p>
    </section>
  );
}
