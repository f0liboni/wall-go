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
  msgThinkingShort: string;
  msgPlacePiece: (name: string) => string;
  msgBuildWall: string;
  msgBuildWallShort: string;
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
  // Rules Guide
  rulesTitle: string;
  rulesSubtitle: string;
  rulesTabQuick: string;
  rulesTabComplete: string;
  rulesTabStrategy: string;
  rulesQuickCards: {
    badge: string;
    title: string;
    body: string;
  }[];
  rulesDiagramMoveCaption: string;
  rulesDiagramTerritoryCaption: string;
  rulesSections: {
    num: string;
    title: string;
    items: string[];
  }[];
  rulesTips: {
    title: string;
    body: string;
  }[];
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
  switchLangTitle: 'Selecionar idioma',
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
  msgThinkingShort: 'Pensando…',
  msgPlacePiece: (name) => `${name}: toque em uma casa livre`,
  msgBuildWall: 'Coloque uma parede ao redor da peça',
  msgBuildWallShort: 'Coloque uma parede',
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
  rulesTitle: 'Regras e Guia de Wall Go',
  rulesSubtitle:
    'Domine o duelo de controle territorial e paredes táticas no tabuleiro 7×7',
  rulesTabQuick: 'Início Rápido',
  rulesTabComplete: 'Regras Completas',
  rulesTabStrategy: 'Estratégia',
  rulesQuickCards: [
    {
      badge: 'OBJETIVO',
      title: 'Conquiste o maior território',
      body: 'Encerre a partida controlando mais casas fechadas do que o seu adversário no tabuleiro 7×7.',
    },
    {
      badge: 'PREPARAÇÃO',
      title: '2 jogadores · 4 peças cada',
      body: 'Posicione suas 4 peças em casas vazias (modo Devil’s Plan com 2 fixas nas diagonais + 2 livres, ou posicionamento livre em ordem serpente).',
    },
    {
      badge: 'SEU TURNO',
      title: 'Mova 0, 1 ou 2 casas e mure',
      body: 'Ande em linha reta ou em "L" (até 2 passos) — ou permaneça na mesma casa — e finalize colocando obrigatoriamente 1 parede adjacente.',
    },
    {
      badge: 'PONTUAÇÃO',
      title: '1 ponto por casa cercada',
      body: 'Cada área completamente isolada por paredes que contenha apenas peças suas pontua 1 ponto por casa.',
    },
    {
      badge: 'VITÓRIA',
      title: 'Separe e domine o tabuleiro',
      body: 'A partida termina quando todas as peças dos dois jogadores estiverem isoladas em seus próprios territórios (ou sem jogadas válidas). Quem somar mais casas vence!',
    },
  ],
  rulesDiagramMoveCaption: 'Movimento em até 2 casas (reto ou em "L") e parede adjacente',
  rulesDiagramTerritoryCaption: 'Território exclusivo pontua; zona vazia é neutra (0 pts)',
  rulesSections: [
    {
      num: '01',
      title: 'Preparação do Tabuleiro',
      items: [
        'Disputado por 2 jogadores (Humano ou IA) em um tabuleiro de madeira 7×7 (49 casas).',
        'Cada jogador controla 4 peças ao longo de toda a partida.',
        'No modo Devil’s Plan, 2 peças de cada lado já começam nas diagonais (B2/F6 e F2/B6) e as 4 restantes entram em ordem serpente (J1 → J2 → J2 → J1).',
        'No modo Livre, os jogadores alternam em ordem serpente até posicionar todas as 8 peças em casas desocupadas.',
      ],
    },
    {
      num: '02',
      title: 'Estrutura do Turno',
      items: [
        'Os jogadores se alternam em turnos.',
        'Cada turno possui dois passos obrigatórios, sempre nesta ordem: primeiro mover uma peça sua e depois erguer uma parede encostada na posição final dela.',
        'Você não pode pular a construção da parede — colocar a parede encerra o seu turno.',
      ],
    },
    {
      num: '03',
      title: 'Regras de Movimento',
      items: [
        'Escolha uma de suas peças e avance 0, 1 ou 2 casas na horizontal ou vertical.',
        'Um movimento de 2 casas pode ser em linha reta ou em formato de "L" (uma casa em uma direção e outra perpendicular).',
        'Ficar parado (0 casas) é permitido tocando novamente na peça selecionada, desde que exista ao menos uma aresta adjacente livre para colocar a parede.',
        'Peças não podem atravessar paredes, sair do tabuleiro, nem passar ou parar em casas ocupadas por outra peça.',
      ],
    },
    {
      num: '04',
      title: 'Construção de Paredes',
      items: [
        'A parede é encaixada no sulco entre a casa final da peça movida e uma casa adjacente (norte, sul, leste ou oeste).',
        'As bordas externas do tabuleiro 7×7 já funcionam como paredes naturais — não se colocam paredes fora do grid.',
        'Não é permitido sobrepor uma parede já existente.',
        'Paredes são permanentes até o fim da partida e bloqueiam ambos os jogadores igualmente.',
        'É totalmente legal prender peças adversárias (ou até as suas próprias) em espaços pequenos.',
      ],
    },
    {
      num: '05',
      title: 'Pontuação e Territórios',
      items: [
        'Uma área completamente fechada por paredes e bordas torna-se território de um jogador quando contém apenas peças dele.',
        'Cada casa dentro do seu território vale 1 ponto.',
        'Ter mais de uma peça própria dentro da mesma área fechada não multiplica os pontos — cada território conta uma única vez.',
        'Áreas fechadas sem nenhuma peça são zonas neutras e valem 0 pontos.',
        'Atenção: ao cercar uma peça do adversário, você cria automaticamente um território para ele — faça isso apenas se a área dele for pequena!',
      ],
    },
    {
      num: '06',
      title: 'Fim de Partida e Desempate',
      items: [
        'O jogo termina imediatamente quando todas as peças dos dois jogadores estiverem completamente separadas por paredes (nenhuma região em disputa restante) ou quando não houver mais jogadas legais.',
        'Vence quem acumular o maior número total de casas em seus territórios.',
        'Em caso de empate na soma total, o desempate oficial favorece quem possuir o maior território único contínuo. Persistindo a igualdade, a partida termina empatada.',
      ],
    },
  ],
  rulesTips: [
    {
      title: 'Espalhe suas peças na abertura',
      body: 'Evite agrupar duas peças lado a lado no início. Peças bem distribuídas entre quadrantes garantem presença em mais frentes e dificultam que o oponente feche grandes blocos sozinho.',
    },
    {
      title: 'Use movimentos em "L" para cortar rotas',
      body: 'Muita gente só olha em linha reta. O passo em "L" permite contornar pontas de parede e cravar um bloqueio exatamente na garganta do território adversário.',
    },
    {
      title: 'Feche o adversário pequeno, não a si mesmo',
      body: 'Antes de fechar uma sala, conte quantas casas ela terá. Prender uma peça rival em 2 ou 3 casas costuma valer ouro, porque tira uma peça inteira dele do resto do tabuleiro.',
    },
    {
      title: 'Fique de olho no desempate',
      body: 'Se o placar estiver apertado no final, tente manter seus blocos conectados em um único grande território contínuo — ele decide empates!',
    },
  ],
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
  switchLangTitle: 'Select language',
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
  msgThinkingShort: 'Thinking…',
  msgPlacePiece: (name) => `${name}: tap an empty square`,
  msgBuildWall: 'Place a wall adjacent to your piece',
  msgBuildWallShort: 'Place a wall',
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
  rulesTitle: 'Wall Go — Rules & Strategy Guide',
  rulesSubtitle:
    'Master 2-player territory control and tactical wall placement on a 7×7 wooden board',
  rulesTabQuick: 'Quick Start',
  rulesTabComplete: 'Complete Rules',
  rulesTabStrategy: 'Strategy',
  rulesQuickCards: [
    {
      badge: 'OBJECTIVE',
      title: 'Claim the largest territory',
      body: 'Finish the match controlling more enclosed squares than your opponent across the 7×7 board.',
    },
    {
      badge: 'SETUP',
      title: '2 players · 4 tokens each',
      body: "Place your 4 tokens on empty squares (Devil's Plan mode with 2 diagonal starters + 2 snake-draft picks, or Free Draft for all 4).",
    },
    {
      badge: 'YOUR TURN',
      title: 'Move 0, 1, or 2 spaces & wall',
      body: 'Move straight or in an "L" shape (up to 2 steps) — or stay on your current tile — then place 1 adjacent wall to end your turn.',
    },
    {
      badge: 'SCORING',
      title: '1 point per enclosed square',
      body: 'Every enclosed region containing only your own token(s) scores 1 point for each tile inside it.',
    },
    {
      badge: 'WINNING',
      title: 'Separate & outscore your rival',
      body: 'The game ends once both players’ tokens are completely separated into exclusive territories (or no legal moves remain). Most squares wins!',
    },
  ],
  rulesDiagramMoveCaption: 'Up to 2-step move (straight or L-shape) + adjacent wall',
  rulesDiagramTerritoryCaption: 'Exclusive territory scores; empty enclosed zones score 0',
  rulesSections: [
    {
      num: '01',
      title: 'Game Setup',
      items: [
        'Played by 2 players (Human or AI) on a 7×7 wooden grid (49 squares total).',
        'Each player controls 4 tokens throughout the match.',
        "In Devil's Plan mode, 2 tokens per player start diagonally (B2/F6 & F2/B6) and the remaining 4 are placed in snake-draft order (P1 → P2 → P2 → P1).",
        'In Free Draft mode, players alternate in snake-draft order until all 8 tokens are placed on unoccupied tiles.',
      ],
    },
    {
      num: '02',
      title: 'Turn Structure',
      items: [
        'Players alternate taking turns.',
        'Every turn has two mandatory actions in exact order: first move one of your tokens, then place a wall directly adjacent to its final square.',
        'Wall placement cannot be skipped — placing the wall completes your turn.',
      ],
    },
    {
      num: '03',
      title: 'Movement Rules',
      items: [
        'Pick one of your tokens and move it 0, 1, or 2 orthogonal squares.',
        'A 2-space move can go in a straight line (horizontally or vertically) or in an "L" shape (one square in one direction, then one square perpendicular).',
        'A 0-space move (staying put) is allowed by tapping your selected token again, provided it has at least one open adjacent edge to build a wall.',
        'Tokens cannot cross walls, leave the board, or pass through / land on tiles occupied by another token.',
      ],
    },
    {
      num: '04',
      title: 'Wall Placement Rules',
      items: [
        'Walls fit into the groove between your moved token’s final tile and one orthogonally adjacent tile (N, S, E, or W).',
        'The outer border of the 7×7 grid already acts as a permanent wall — walls cannot be placed along the outer edge.',
        'Walls cannot overlap with existing walls.',
        'Once placed, walls are permanent for the rest of the match and block both players equally.',
        'Completely trapping an opponent’s token (or your own) in a small pocket is completely legal.',
      ],
    },
    {
      num: '05',
      title: 'Scoring & Territories',
      items: [
        'An enclosed area bounded by walls and board edges becomes your territory if it contains only your token(s).',
        'Each square inside your controlled territories counts as 1 point.',
        'Having multiple tokens of yours inside the same enclosed area does not double the score — each territory is counted once.',
        'Enclosed pockets with no tokens inside are neutral zones and award 0 points.',
        'Watch out: sealing off an opponent’s token creates a territory for them — only trap them when their pocket is tiny!',
      ],
    },
    {
      num: '06',
      title: 'Game End & Tiebreaker',
      items: [
        'The match ends immediately once all tokens from both players are completely separated by walls (no contested regions remain), or when no legal moves exist.',
        'The player with the highest total territory score wins.',
        'If total scores tie, the official tiebreaker awards victory to the player with the largest single contiguous territory. If that also ties, the match is a draw.',
      ],
    },
  ],
  rulesTips: [
    {
      title: 'Spread your influence early',
      body: 'Avoid clustering two tokens right next to each other during setup. Covering separate quadrants keeps your expansion flexible and denies easy corners to your rival.',
    },
    {
      title: 'Leverage L-shaped cuts',
      body: 'Straight lines are predictable. An L-shaped 2-step move lets you slip around a wall tip and slam a barrier right across your opponent’s main corridor.',
    },
    {
      title: 'Trap rivals in tiny pockets',
      body: 'Sealing an enemy token inside a 2- or 3-square box takes an entire piece out of the fight for the rest of the board — a massive tempo win.',
    },
    {
      title: 'Play for the tiebreaker',
      body: 'In tight endgames, keeping your squares linked as one large continuous region instead of split pockets can swing a tied match in your favor.',
    },
  ],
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
