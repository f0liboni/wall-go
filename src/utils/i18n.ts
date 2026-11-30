import { Difficulty, MoveRecord } from '../engine/types';
import { formatCoord, formatWallDirection, sameCoord } from '../engine/board';

export type Locale = 'pt-BR' | 'en';

const STORAGE_KEY = 'wallgo-locale';

const LUSOPHONE_TIMEZONES = new Set([
  'America/Sao_Paulo',
  'America/Fortaleza',
  'America/Recife',
  'America/Bahia',
  'America/Belem',
  'America/Manaus',
  'America/Cuiaba',
  'America/Campo_Grande',
  'America/Porto_Velho',
  'America/Boa_Vista',
  'America/Rio_Branco',
  'America/Maceio',
  'America/Araguaina',
  'America/Santarem',
  'America/Noronha',
  'America/Eirunepe',
  'Europe/Lisbon',
  'Atlantic/Azores',
  'Atlantic/Madeira',
]);

/**
 * Detecta o idioma inicial com base na preferência salva, idioma do navegador
 * e região/fuso horário do dispositivo.
 */
export function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'en';

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'pt-BR' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }

  // 1. Idioma configurado no navegador
  const navLangs: string[] = [];
  if (Array.isArray(navigator.languages)) {
    navLangs.push(...navigator.languages);
  }
  if (navigator.language) {
    navLangs.push(navigator.language);
  }

  for (const lang of navLangs) {
    const lower = lang.toLowerCase();
    if (lower.startsWith('pt')) return 'pt-BR';
    if (lower.startsWith('en')) {
      // Se o navegador está em inglês, ainda checamos fuso horário brasileiro/lusófono?
      // Não: respeitamos explicitamente o idioma principal do navegador caso seja EN,
      // mas se não houver idioma definido caímos no fuso horário abaixo.
      break;
    }
  }

  // 2. Região / fuso horário geográfico do dispositivo
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions();
    if (resolved.locale?.toLowerCase().startsWith('pt')) return 'pt-BR';
    if (resolved.timeZone && LUSOPHONE_TIMEZONES.has(resolved.timeZone)) {
      return 'pt-BR';
    }
  } catch {
    // ignore Intl errors
  }

  // Se qualquer idioma secundário do navegador for português, usa pt-BR
  if (navLangs.some((l) => l.toLowerCase().startsWith('pt'))) {
    return 'pt-BR';
  }

  return 'en';
}

export function saveLocale(locale: Locale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // ignore storage errors
  }
}

export interface Translations {
  docTitle: string;
  // Top bar
  undo: string;
  undoTitle: string;
  restart: string;
  restartTitle: string;
  newGame: string;
  rules: string;
  mute: string;
  unmute: string;
  switchLangTitle: string;
  // Player defaults
  defaultYou: string;
  defaultAI: string;
  defaultAI1: string;
  defaultPlayer1: string;
  defaultPlayer2: string;
  // HUD
  yourTurn: string;
  waiting: string;
  largestArea: (n: number) => string;
  pts: string;
  wallsCount: (n: number) => string;
  lastMovePrefix: string;
  back: string;
  viewScore: string;
  // Turn banner
  tagEnd: string;
  tagStart: string;
  tagTurn: (n: number) => string;
  tagPlace: (cur: number, total: number) => string;
  tagStep1: string;
  tagStep2: string;
  msgDraw: (names: string) => string;
  msgWin: (names: string) => string;
  msgThinking: (name: string) => string;
  msgPlacePiece: (name: string) => string;
  msgBuildWall: string;
  msgMovePiece: string;
  msgSelectPiece: (name: string) => string;
  // Difficulty
  difficulty: Record<Difficulty, string>;
  // Board aria
  boardAria: string;
  cellAria: (coord: string) => string;
  stayTitle: string;
  placeWallHAria: (label: string) => string;
  placeWallVAria: (label: string) => string;
  breakWallAria: string;
  // Setup Modal
  setupTitle: string;
  setupSubtitle: string;
  close: string;
  gameMode: string;
  modeVsAI: string;
  modeLocal: string;
  playersSection: string;
  human: string;
  ai: string;
  playerNameAria: (n: number) => string;
  aiDifficultyAria: (n: number) => string;
  initialSetup: string;
  setupDevilsPlan: string;
  setupFreeDraft: string;
  turnTimer: string;
  timerOff: string;
  cancel: string;
  startMatch: string;
  // Rules Modal
  rulesTitle: string;
  rulesSubtitle: string;
  rulesGoalTitle: string;
  rulesGoalBody: string;
  rulesSetupTitle: string;
  rulesSetupBody1: string;
  rulesSetupBody2: string;
  rulesSetupBody3: string;
  rulesTurnTitle: string;
  rulesTurnStep1Title: string;
  rulesTurnStep1Body: string;
  rulesTurnStep2Title: string;
  rulesTurnStep2Body: string;
  rulesEndTitle: string;
  rulesEndBody: string;
  rulesGotIt: string;
  // Game Over Modal
  overKickerDraw: string;
  overKickerEnd: string;
  overTitleDraw: (names: string) => string;
  overTitleWin: (names: string) => string;
  overReasonTiebreaker: string;
  overReasonDraw: string;
  overReasonTerritory: (turns: number) => string;
  overRegions: (sizes: number[], largest: number) => string;
  overNoRegion: string;
  overSquares: string;
  overInspectBoard: string;
  overConfigure: string;
  overRematch: string;
  andConj: string;
}

const PT_BR: Translations = {
  docTitle: 'WALL GO — Estratégia de Território',
  undo: 'Desfazer',
  undoTitle: 'Desfazer última jogada',
  restart: 'Reiniciar',
  restartTitle: 'Reiniciar partida',
  newGame: 'Nova Partida',
  rules: 'Regras',
  mute: 'Silenciar som',
  unmute: 'Ativar som',
  switchLangTitle: 'Mudar idioma para Inglês',
  defaultYou: 'Você',
  defaultAI: 'IA Estrategista',
  defaultAI1: 'IA Terracota',
  defaultPlayer1: 'Jogador 1',
  defaultPlayer2: 'Jogador 2',
  yourTurn: 'Sua vez',
  waiting: 'Aguardando',
  largestArea: (n) => `Maior área: ${n}`,
  pts: 'pts',
  wallsCount: (n) => `Paredes: ${n}`,
  lastMovePrefix: 'Última:',
  back: '← Voltar',
  viewScore: 'Ver Placar',
  tagEnd: 'FIM',
  tagStart: 'INÍCIO',
  tagTurn: (n) => `TURNO ${n}`,
  tagPlace: (cur, total) => `POSICIONAR ${cur}/${total}`,
  tagStep1: 'PASSO 1/2',
  tagStep2: 'PASSO 2/2',
  msgDraw: (names) => `Empate: ${names}`,
  msgWin: (names) => `Vitória de ${names}!`,
  msgThinking: (name) => `${name} pensando…`,
  msgPlacePiece: (name) => `${name}: toque em uma casa livre`,
  msgBuildWall: 'Coloque uma parede ao redor da peça',
  msgMovePiece: 'Mova 1–2 casas ou toque na peça para ficar parado',
  msgSelectPiece: (name) => `${name}: escolha uma peça`,
  difficulty: {
    easy: 'Fácil',
    medium: 'Médio',
    hard: 'Difícil',
  },
  boardAria: 'Tabuleiro Wall Go 7 por 7',
  cellAria: (coord) => `Casa ${coord}`,
  stayTitle: 'Toque novamente para permanecer nesta casa (0 passos) e construir parede',
  placeWallHAria: (label) => `Construir parede horizontal em ${label}`,
  placeWallVAria: (label) => `Construir parede vertical em ${label}`,
  breakWallAria: 'Quebrar esta parede',
  setupTitle: 'Nova Partida (2 Jogadores)',
  setupSubtitle: 'Escolha entre jogar contra a IA ou duelo local no mesmo dispositivo',
  close: 'Fechar',
  gameMode: 'Modo de Jogo',
  modeVsAI: '1 vs IA',
  modeLocal: '2 Jogadores (Local)',
  playersSection: 'Jogadores (4 peças cada)',
  human: 'Humano',
  ai: 'IA',
  playerNameAria: (n) => `Nome do jogador ${n}`,
  aiDifficultyAria: (n) => `Dificuldade da IA ${n}`,
  initialSetup: 'Posicionamento Inicial',
  setupDevilsPlan: "Devil's Plan (2 + 2)",
  setupFreeDraft: 'Livre (4 cada)',
  turnTimer: 'Tempo por Turno',
  timerOff: 'Livre',
  cancel: 'Cancelar',
  startMatch: 'Iniciar Partida',
  rulesTitle: 'Como Jogar Wall Go',
  rulesSubtitle: "Regras oficiais para 2 jogadores — estilo The Devil's Plan",
  rulesGoalTitle: 'Objetivo',
  rulesGoalBody:
    'Cercar a maior área possível no tabuleiro 7×7 usando paredes permanentes. As bordas externas do tabuleiro já funcionam como paredes.',
  rulesSetupTitle: 'Posicionamento Inicial',
  rulesSetupBody1: 'Cada jogador controla 4 peças. No modo Devil\'s Plan, 2 peças de cada jogador começam nas diagonais (',
  rulesSetupBody2: ') e as 4 restantes entram em ordem serpente (J1 → J2 → J2 → J1). No modo Livre, todas as 8 peças entram em ordem serpente.',
  rulesSetupBody3: 'B2/F6 e F2/B6',
  rulesTurnTitle: 'Estrutura do Turno (2 Passos Obrigatórios)',
  rulesTurnStep1Title: 'Mover uma peça (0, 1 ou 2 casas):',
  rulesTurnStep1Body:
    'avance na horizontal ou vertical (inclusive em "L"). Você pode tocar novamente na própria peça para ficar parado (0 passos). Não é permitido atravessar paredes nem outras peças.',
  rulesTurnStep2Title: 'Construir 1 parede:',
  rulesTurnStep2Body:
    'coloque uma parede em uma das arestas livres imediatamente adjacentes à posição final da peça movida. Paredes são permanentes e bloqueiam ambos os jogadores.',
  rulesEndTitle: 'Fim de Jogo e Pontuação',
  rulesEndBody:
    'A partida termina assim que todas as peças dos dois jogadores estiverem completamente separadas por paredes. Cada área fechada contendo peças de apenas um jogador soma 1 ponto por casa. Áreas vazias são neutras (0 pontos). Em caso de empate no total, vence quem tiver o maior território único contínuo.',
  rulesGotIt: 'Entendi, vamos jogar!',
  overKickerDraw: 'EMPATE PERFEITO',
  overKickerEnd: 'FIM DE PARTIDA',
  overTitleDraw: (names) => `Empate: ${names}`,
  overTitleWin: (names) => `${names} venceu!`,
  overReasonTiebreaker:
    'Vitória decidida no critério de desempate: maior território único contínuo.',
  overReasonDraw: 'Mesma pontuação total e mesmo maior território único.',
  overReasonTerritory: (turns) =>
    `Territórios completamente selados em ${turns} turnos.`,
  overRegions: (sizes, largest) =>
    `Territórios: ${sizes.join(' + ')} (maior: ${largest})`,
  overNoRegion: 'Nenhum território fechado',
  overSquares: 'casas',
  overInspectBoard: 'Ver Tabuleiro',
  overConfigure: 'Configurar',
  overRematch: 'Revanche',
  andConj: ' e ',
};

const EN: Translations = {
  docTitle: 'WALL GO — Territory Strategy Game',
  undo: 'Undo',
  undoTitle: 'Undo last move',
  restart: 'Restart',
  restartTitle: 'Restart match',
  newGame: 'New Game',
  rules: 'Rules',
  mute: 'Mute sound',
  unmute: 'Enable sound',
  switchLangTitle: 'Switch language to Portuguese (Brazil)',
  defaultYou: 'You',
  defaultAI: 'Strategist AI',
  defaultAI1: 'Terracotta AI',
  defaultPlayer1: 'Player 1',
  defaultPlayer2: 'Player 2',
  yourTurn: 'Your turn',
  waiting: 'Waiting',
  largestArea: (n) => `Largest area: ${n}`,
  pts: 'pts',
  wallsCount: (n) => `Walls: ${n}`,
  lastMovePrefix: 'Last:',
  back: '← Back',
  viewScore: 'View Score',
  tagEnd: 'OVER',
  tagStart: 'SETUP',
  tagTurn: (n) => `TURN ${n}`,
  tagPlace: (cur, total) => `PLACE ${cur}/${total}`,
  tagStep1: 'STEP 1/2',
  tagStep2: 'STEP 2/2',
  msgDraw: (names) => `Draw: ${names}`,
  msgWin: (names) => `${names} wins!`,
  msgThinking: (name) => `${name} thinking…`,
  msgPlacePiece: (name) => `${name}: tap an empty square`,
  msgBuildWall: 'Place a wall adjacent to your piece',
  msgMovePiece: 'Move 1–2 squares, or tap the piece to stay put',
  msgSelectPiece: (name) => `${name}: select a piece`,
  difficulty: {
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
  },
  boardAria: '7 by 7 Wall Go board',
  cellAria: (coord) => `Square ${coord}`,
  stayTitle: 'Tap again to stay on this square (0 steps) and place a wall',
  placeWallHAria: (label) => `Place horizontal wall at ${label}`,
  placeWallVAria: (label) => `Place vertical wall at ${label}`,
  breakWallAria: 'Break this wall',
  setupTitle: 'New Match (2 Players)',
  setupSubtitle: 'Play solo against the AI or locally on the same device',
  close: 'Close',
  gameMode: 'Game Mode',
  modeVsAI: '1 vs AI',
  modeLocal: '2 Players (Local)',
  playersSection: 'Players (4 pieces each)',
  human: 'Human',
  ai: 'AI',
  playerNameAria: (n) => `Player ${n} name`,
  aiDifficultyAria: (n) => `AI ${n} difficulty`,
  initialSetup: 'Initial Placement',
  setupDevilsPlan: "Devil's Plan (2 + 2)",
  setupFreeDraft: 'Free Draft (4 each)',
  turnTimer: 'Turn Timer',
  timerOff: 'No limit',
  cancel: 'Cancel',
  startMatch: 'Start Match',
  rulesTitle: 'How to Play Wall Go',
  rulesSubtitle: "Official 2-player rules — inspired by The Devil's Plan",
  rulesGoalTitle: 'Objective',
  rulesGoalBody:
    'Enclose the largest total territory on the 7×7 grid using permanent walls. The outer border of the board already counts as walls.',
  rulesSetupTitle: 'Initial Placement',
  rulesSetupBody1:
    "Each player controls 4 pieces. In Devil's Plan mode, 2 pieces per player start diagonally (",
  rulesSetupBody2:
    ') and the remaining 4 are placed in snake-draft order (P1 → P2 → P2 → P1). In Free Draft mode, all 8 pieces are placed in snake-draft order.',
  rulesSetupBody3: 'B2/F6 & F2/B6',
  rulesTurnTitle: 'Turn Structure (2 Mandatory Steps)',
  rulesTurnStep1Title: 'Move one piece (0, 1, or 2 squares):',
  rulesTurnStep1Body:
    'move orthogonally (straight or L-shape). You can tap your selected piece again to stay put (0 steps). Pieces cannot jump over walls or other pieces.',
  rulesTurnStep2Title: 'Build 1 wall:',
  rulesTurnStep2Body:
    'place one wall on any open edge immediately adjacent to the moved piece’s final square. Walls are permanent and block both players.',
  rulesEndTitle: 'Game End & Scoring',
  rulesEndBody:
    'The match ends as soon as all pieces of both players are completely separated by walls. Every enclosed area containing pieces of only one player scores 1 point per square. Empty areas score 0 points. If total scores tie, the player with the largest single contiguous territory wins.',
  rulesGotIt: 'Got it, let’s play!',
  overKickerDraw: 'PERFECT DRAW',
  overKickerEnd: 'MATCH COMPLETE',
  overTitleDraw: (names) => `Draw: ${names}`,
  overTitleWin: (names) => `${names} wins!`,
  overReasonTiebreaker:
    'Decided by official tiebreaker: largest single contiguous territory.',
  overReasonDraw: 'Equal total squares and equal largest single territory.',
  overReasonTerritory: (turns) =>
    `All territories sealed in ${turns} turns.`,
  overRegions: (sizes, largest) =>
    `Territories: ${sizes.join(' + ')} (largest: ${largest})`,
  overNoRegion: 'No enclosed territory',
  overSquares: 'squares',
  overInspectBoard: 'View Board',
  overConfigure: 'Configure',
  overRematch: 'Rematch',
  andConj: ' & ',
};

export const TRANSLATIONS: Record<Locale, Translations> = {
  'pt-BR': PT_BR,
  en: EN,
};

const DIR_EN: Record<string, string> = {
  N: 'N',
  S: 'S',
  L: 'E',
  O: 'W',
};

export function formatMoveNotation(record: MoveRecord, locale: Locale): string {
  if (record.kind === 'place') {
    return locale === 'pt-BR'
      ? `Posiciona em ${formatCoord(record.to)}`
      : `Places at ${formatCoord(record.to)}`;
  }

  const from = record.from ?? record.to;
  const movePart = sameCoord(from, record.to)
    ? locale === 'pt-BR'
      ? `${formatCoord(from)} (fixo)`
      : `${formatCoord(from)} (stay)`
    : `${formatCoord(from)} → ${formatCoord(record.to)}`;

  const rawDir = record.wall ? formatWallDirection(record.to, record.wall) : '?';
  if (locale === 'pt-BR') {
    return `${movePart} · Parede ${rawDir}`;
  }
  return `${movePart} · Wall ${DIR_EN[rawDir] ?? rawDir}`;
}

/**
 * Converte nomes padrão de jogadores ao trocar de idioma sem sobrescrever nomes customizados.
 */
export function localizeDefaultPlayerName(name: string, target: Locale): string {
  const ptToEn: Record<string, string> = {
    Você: EN.defaultYou,
    'IA Estrategista': EN.defaultAI,
    'IA Terracota': EN.defaultAI1,
    'IA Âmbar': EN.defaultAI1,
    'Jogador 1': EN.defaultPlayer1,
    'Jogador 2': EN.defaultPlayer2,
  };
  const enToPt: Record<string, string> = {
    You: PT_BR.defaultYou,
    'Strategist AI': PT_BR.defaultAI,
    'Terracotta AI': PT_BR.defaultAI1,
    'Player 1': PT_BR.defaultPlayer1,
    'Player 2': PT_BR.defaultPlayer2,
  };
  return target === 'en' ? (ptToEn[name] ?? name) : (enToPt[name] ?? name);
}
