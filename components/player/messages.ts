export interface ConfirmMessages {
  readonly button: string;
  readonly title: string;
  readonly description: string;
  readonly confirm: string;
}

export interface PlayerMessages {
  readonly pageTitle: string;
  readonly pageDescription: string;
  readonly heading: string;
  readonly codeLabel: string;
  readonly codeLoading: string;
  readonly gridLabel: string;
  readonly bannerHint: string;
  readonly bannerLine: string;
  readonly bannerFull: string;
  readonly newCard: ConfirmMessages;
  readonly clearMarks: ConfirmMessages;
  readonly storageFailed: string;
}

export const PLAYER_MESSAGES = {
  pageTitle: 'Sua cartela',
  pageDescription: 'Sua cartela do Bingo de Natal: toque nos números cantados e grite BINGO quando completar uma linha.',
  heading: 'Bingo de Natal',
  codeLabel: 'Sua cartela',
  codeLoading: 'Carregando sua cartela',
  gridLabel: 'Sua cartela de bingo',
  bannerHint: 'Toque nos números que o sorteador cantar.',
  bannerLine: 'Linha completa! Grite BINGO!',
  bannerFull: 'Cartela cheia! Grite BINGO!',
  newCard: {
    button: 'Nova cartela',
    title: 'Trocar de cartela?',
    description: 'Você vai receber uma cartela nova e as marcações desta cartela serão apagadas.',
    confirm: 'Trocar cartela',
  },
  clearMarks: {
    button: 'Limpar marcações',
    title: 'Limpar marcações?',
    description: 'A cartela continua a mesma. Só as marcações saem, para uma nova rodada.',
    confirm: 'Limpar',
  },
  storageFailed: 'Não foi possível salvar neste navegador. Não feche esta aba.',
} as const satisfies PlayerMessages;
