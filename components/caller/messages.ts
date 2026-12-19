import type { WinLine } from '@/lib/bingo';
import { COLUMN_LETTERS } from '@/lib/bingo';

export interface CallerConfirmMessages {
  readonly button: string;
  readonly title: string;
  readonly confirm: string;
}

export const CALLER_MESSAGES = {
  pageTitle: 'Sorteio',
  pageDescription: 'Sorteador do Bingo de Natal: gire o globo, solte a bola e confira as cartelas.',
  heading: 'Sorteio',
  stageLabel: 'Globo do sorteio',

  sound: {
    on: 'Som ligado',
    off: 'Som desligado',
  },

  release: 'Soltar bola',
  autoTurn: 'Girar sozinho',
  gameOver: 'Fim do jogo',
  hint: {
    turns: 'Gire a manivela 2 voltas para soltar a bola.',
    ready: 'Pronto! Toque em Soltar bola.',
    busy: 'Sorteando…',
    gameOver: 'Todas as 75 bolas foram sorteadas.',
  },

  display: {
    label: 'Bola sorteada',
    empty: 'Gire a manivela e solte uma bola',
    announce: (ball: string) => `Bola sorteada: ${ball}`,
    announceFinal: (ball: string) => `Bola sorteada: ${ball}. Fim do jogo.`,
  },

  recent: {
    heading: 'Últimas bolas',
    empty: 'Nenhuma bola sorteada ainda',
    count: (n: number, total: number) => `${n} de ${total}`,
    countLabel: 'Bolas sorteadas',
  },

  board: {
    heading: 'Tabuleiro',
    rowLabel: (letter: string) => `Coluna ${letter}`,
    drawn: 'sorteado',
    last: 'última bola',
  },

  undo: {
    button: 'Desfazer último',
    title: 'Desfazer último sorteio?',
    description: (ball: string) => `Devolver a bola ${ball} para o globo?`,
    confirm: 'Devolver bola',
  },
  newGame: {
    button: 'Novo jogo',
    title: 'Começar um novo jogo?',
    description: 'Todas as bolas voltam para o globo e o histórico é apagado.',
    confirm: 'Novo jogo',
  },

  checker: {
    button: 'Conferir cartela',
    title: 'Conferir cartela',
    close: 'Fechar',
    inputLabel: 'Código da cartela',
    inputHint: 'Digite os 5 caracteres do código que aparece na cartela do jogador.',
    invalidChars: (chars: readonly string[]) =>
      `${chars.length === 1 ? 'Caractere inválido' : 'Caracteres inválidos'}: ${chars.join(', ')}. O código usa letras e números, sem I, L, O, 0 e 1.`,
    wrongLength: 'O código tem 5 caracteres.',
    gridLabel: 'Cartela conferida',
    cardHeading: (code: string) => `Cartela ${code}`,
    full: 'Cartela cheia!',
    lines: 'BINGO! Linha completa:',
    none: 'Nenhuma linha completa ainda',
    missing: (n: number) =>
      n === 1 ? 'Falta 1 número para completar uma linha' : `Faltam ${n} números para completar uma linha`,
  },

  storageFailed: 'Não foi possível salvar neste navegador. Não feche esta aba.',
} as const;

export function lineName(line: WinLine): string {
  if (line.kind === 'row') return `Linha ${line.index + 1}`;
  if (line.kind === 'column') return `Coluna ${COLUMN_LETTERS[line.index]}`;
  return line.index === 0 ? 'Diagonal principal' : 'Diagonal secundária';
}
