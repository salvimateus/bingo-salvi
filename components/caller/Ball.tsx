import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react';
import { letterFor } from '@/lib/bingo';
import styles from './Ball.module.css';

const ballColor = (n: number): string => `var(--col-${letterFor(n).toLowerCase()})`;

export interface BallProps extends HTMLAttributes<HTMLElement> {
  n: number;
  as?: 'div' | 'li' | 'span';
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}

/** A bingo ball: column color, cream label disc, letter and number. Size it with `--ball-size`. */
export function Ball({ n, as = 'div', className, style, children, ref, ...rest }: BallProps) {
  const Tag = as as 'div';
  return (
    <Tag
      ref={ref as Ref<HTMLDivElement>}
      className={className ? `${styles.ball} ${className}` : styles.ball}
      style={{ ...style, '--ball': ballColor(n) } as CSSProperties}
      {...rest}
    >
      <span className={styles.label} aria-hidden="true">
        <span className={styles.letter}>{letterFor(n)}</span>
        <span className={styles.number}>{n}</span>
      </span>
      {children}
    </Tag>
  );
}

/** The same ball as a detached DOM element, for animations outside React. */
export function createBallElement(n: number, className?: string): HTMLElement {
  const el = document.createElement('div');
  el.className = className ? `${styles.ball} ${className}` : styles.ball;
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--ball', ballColor(n));
  const label = document.createElement('span');
  label.className = styles.label;
  const letter = document.createElement('span');
  letter.className = styles.letter;
  letter.textContent = letterFor(n);
  const number = document.createElement('span');
  number.className = styles.number;
  number.textContent = String(n);
  label.append(letter, number);
  el.append(label);
  return el;
}
