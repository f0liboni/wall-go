import {
  analyzeTerritories,
  computeScores,
  formatCoord,
  formatWallDirection,
  getBreakableWallsForPlayer,
  getExistingAdjacentWalls,
  getPieceAt,
  getReachableDestinations,
  isValidWallEdge,
  sameCoord,
  wallKey,
} from './board';
import {
  Coord,
  GameConfig,
  GameState,
  MoveRecord,
  Piece,
  PlayerConfig,
  PlayerId,
  WallEdge,
} from './types';

export const DEFAULT_PLAYERS: Record<PlayerId, { name: string; colorKey: PlayerConfig['colorKey'] }> = {
  0: { name: 'Âmbar', colorKey: 'amber' },
  1: { name: 'Ciano', colorKey: 'cyan' },
  2: { name: 'Carmesim', colorKey: 'rose' },
  3: { name: 'Esmeralda', colorKey: 'emerald' },
};

export function createDefaultConfig(
  playerCount: 2 | 3 | 4 = 2,
  vsAI = true,
): GameConfig {
  const players: PlayerConfig[] = [];
  for (let i = 0; i < playerCount; i++) {
    const id = i as PlayerId;
    const preset = DEFAULT_PLAYERS[id];
    const isAI = vsAI && i > 0;
    players.push({
      id,
      name: isAI
        ? playerCount === 2
          ? 'IA Estrategista'
          : `IA ${preset.name}`
        : playerCount === 2 && vsAI && i === 0
          ? 'Você'
          : `Jogador ${i + 1}`,
      isAI,
      aiDifficulty: 'medium',
      colorKey: preset.colorKey,
    });
  }

  return {
    players,
    setupVariant: playerCount === 2 ? 'devils-plan' : 'free-draft',
    wallBreakEnabled: playerCount >= 3,
    turnTimeSeconds: null,
  };
}

function buildSnakeQueue(playerIds: PlayerId[], rounds: number): PlayerId[] {
  const queue: PlayerId[] = [];
  for (let round = 0; round < rounds; round++) {
    const order = round % 2 === 0 ? [...playerIds] : [...playerIds].reverse();
    queue.push(...order);
  }
  return queue;
}

export function createInitialGameState(config: GameConfig): GameState {
  const playerIds = config.players.map((p) => p.id);
  const pieces: Piece[] = [];
  let setupQueue: PlayerId[] = [];

  if (playerIds.length === 2 && config.setupVariant === 'devils-plan') {
    // Setup oficial 2P estilo The Devil's Plan:
    // 2 peças pré-posicionadas em diagonais (B2, F6 para J1; F2, B6 para J2)
    // + 2 peças cada em draft serpente (J1, J2, J2, J1)
    pieces.push(
      { id: 'p0-0', playerId: 0, row: 1, col: 1 },
      { id: 'p0-1', playerId: 0, row: 5, col: 5 },
      { id: 'p1-0', playerId: 1, row: 1, col: 5 },
      { id: 'p1-1', playerId: 1, row: 5, col: 1 },
    );
    setupQueue = buildSnakeQueue(playerIds, 2);
  } else if (playerIds.length === 2) {
    // 4 peças cada em draft serpente
    setupQueue = buildSnakeQueue(playerIds, 4);
  } else {
    // 3P ou 4P: 2 peças cada em draft serpente
    setupQueue = buildSnakeQueue(playerIds, 2);
  }

  const wallBreaksLeft: Record<PlayerId, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const declinedFinalBreak: Record<PlayerId, boolean> = {
    0: false,
    1: false,
    2: false,
    3: false,
  };
  for (const pid of playerIds) {
    wallBreaksLeft[pid] = config.wallBreakEnabled ? 1 : 0;
  }

  return {
    config,
    phase: 'setup',
    pieces,
    walls: {},
    setupQueue,
    setupIndex: 0,
    currentPlayerIndex: 0,
    turnNumber: 1,
    wallBreaksLeft,
    declinedFinalBreak,
    awaitingFinalBreakDecision: false,
    history: [],
    lastWallKey: null,
    lastMovedPieceId: null,
    winnerIds: [],
    isDraw: false,
    winReason: null,
  };
}

export function getActivePlayer(state: GameState): PlayerConfig {
  if (state.phase === 'setup') {
    const pid = state.setupQueue[state.setupIndex];
    return state.config.players.find((p) => p.id === pid) ?? state.config.players[0];
  }
  return state.config.players[state.currentPlayerIndex];
}

export function placeInitialPiece(state: GameState, coord: Coord): GameState {
  if (state.phase !== 'setup') {
    throw new Error('Não está na fase de posicionamento.');
  }
  if (getPieceAt(state.pieces, coord)) {
    throw new Error('Casa já ocupada.');
  }

  const playerId = state.setupQueue[state.setupIndex];
  const existingCount = state.pieces.filter((p) => p.playerId === playerId).length;
  const newPiece: Piece = {
    id: `p${playerId}-${existingCount}`,
    playerId,
    row: coord.row,
    col: coord.col,
  };

  const nextPieces = [...state.pieces, newPiece];
  const nextSetupIndex = state.setupIndex + 1;
  const finishedSetup = nextSetupIndex >= state.setupQueue.length;

  const record: MoveRecord = {
    turnNumber: state.history.length + 1,
    playerId,
    kind: 'place',
    pieceId: newPiece.id,
    to: coord,
    notation: `Posiciona em ${formatCoord(coord)}`,
  };

  return {
    ...state,
    pieces: nextPieces,
    setupIndex: nextSetupIndex,
    phase: finishedSetup ? 'playing' : 'setup',
    currentPlayerIndex: 0,
    turnNumber: finishedSetup ? 1 : state.turnNumber,
    history: [...state.history, record],
    lastMovedPieceId: newPiece.id,
  };
}

export function playerHasLegalTurn(
  playerId: PlayerId,
  pieces: Piece[],
  walls: Record<string, PlayerId>,
): boolean {
  const playerPieces = pieces.filter((p) => p.playerId === playerId);
  for (const piece of playerPieces) {
    if (getReachableDestinations(piece, pieces, walls).length > 0) {
      return true;
    }
  }
  return false;
}

function finalizeGame(state: GameState): GameState {
  const regions = analyzeTerritories(state.pieces, state.walls);
  const playerIds = state.config.players.map((p) => p.id);
  const scores = computeScores(regions, playerIds);

  const sorted = [...scores].sort((a, b) => {
    if (b.totalSquares !== a.totalSquares) return b.totalSquares - a.totalSquares;
    return b.largestTerritory - a.largestTerritory;
  });

  const best = sorted[0];
  const topByTotal = sorted.filter((s) => s.totalSquares === best.totalSquares);
  const topByBoth = topByTotal.filter(
    (s) => s.largestTerritory === best.largestTerritory,
  );

  const isDraw = topByBoth.length > 1;
  let winReason: GameState['winReason'] = 'territory';
  if (isDraw) {
    winReason = 'draw';
  } else if (topByTotal.length > 1) {
    winReason = 'tiebreaker';
  }

  return {
    ...state,
    phase: 'gameover',
    awaitingFinalBreakDecision: false,
    winnerIds: topByBoth.map((s) => s.playerId),
    isDraw,
    winReason,
  };
}

/**
 * Avança o turno verificando separação de territórios, Quebra-Parede restante e fim de jogo.
 */
function advanceTurnOrEnd(state: GameState, fromPlayerIndex: number): GameState {
  const regions = analyzeTerritories(state.pieces, state.walls);
  const hasContested = regions.some((r) => r.status === 'contested');
  const numPlayers = state.config.players.length;

  if (!hasContested) {
    // Todos os jogadores estão separados em regiões exclusivas.
    // Verifica se algum jogador ainda tem Quebra-Parede não recusado e parede adjacente quebrável.
    for (let offset = 1; offset <= numPlayers; offset++) {
      const idx = (fromPlayerIndex + offset) % numPlayers;
      const pid = state.config.players[idx].id;
      if (
        state.wallBreaksLeft[pid] > 0 &&
        !state.declinedFinalBreak[pid] &&
        getBreakableWallsForPlayer(pid, state.pieces, state.walls).length > 0
      ) {
        return {
          ...state,
          currentPlayerIndex: idx,
          turnNumber: state.turnNumber + 1,
          awaitingFinalBreakDecision: true,
        };
      }
    }
    return finalizeGame(state);
  }

  // Ainda existem regiões disputadas: encontra próximo jogador com jogada legal
  for (let offset = 1; offset <= numPlayers; offset++) {
    const idx = (fromPlayerIndex + offset) % numPlayers;
    const pid = state.config.players[idx].id;
    if (playerHasLegalTurn(pid, state.pieces, state.walls)) {
      return {
        ...state,
        currentPlayerIndex: idx,
        turnNumber: state.turnNumber + 1,
        awaitingFinalBreakDecision: false,
      };
    }
  }

  return finalizeGame(state);
}

/**
 * Executa um turno completo: (opcional) Quebra-Parede + Mover Peça (0-2) + Construir Parede.
 */
export function executeTurn(
  state: GameState,
  params: {
    pieceId: string;
    to: Coord;
    wall: WallEdge;
    brokenWall?: WallEdge;
  },
): GameState {
  if (state.phase !== 'playing') {
    throw new Error('A partida não está em andamento.');
  }

  const activePlayer = getActivePlayer(state);
  const piece = state.pieces.find((p) => p.id === params.pieceId);
  if (!piece || piece.playerId !== activePlayer.id) {
    throw new Error('Peça inválida para o jogador atual.');
  }

  const nextWalls = { ...state.walls };
  const nextWallBreaksLeft = { ...state.wallBreaksLeft };
  const nextDeclined = { ...state.declinedFinalBreak };

  // 1. Quebra-Parede opcional antes do movimento
  if (params.brokenWall) {
    if (nextWallBreaksLeft[activePlayer.id] <= 0) {
      throw new Error('Jogador não possui mais Quebra-Parede.');
    }
    const bKey = wallKey(params.brokenWall);
    if (nextWalls[bKey] === undefined) {
      throw new Error('Não existe parede nessa posição para quebrar.');
    }
    const adjExisting = getExistingAdjacentWalls(piece, nextWalls);
    const isAdj = adjExisting.some((w) => wallKey(w) === bKey);
    if (!isAdj) {
      throw new Error('A parede quebrada deve ser adjacente à peça escolhida.');
    }
    delete nextWalls[bKey];
    nextWallBreaksLeft[activePlayer.id] -= 1;
    // Resetar recusas pois o tabuleiro pode ter sido reconectado
    for (const p of state.config.players) {
      nextDeclined[p.id] = false;
    }
  }

  // 2. Validar movimento
  const destinations = getReachableDestinations(piece, state.pieces, nextWalls);
  const dest = destinations.find((d) => sameCoord(d.coord, params.to));
  if (!dest) {
    throw new Error('Destino de movimento inválido.');
  }

  // 3. Validar parede construída
  if (!isValidWallEdge(params.wall)) {
    throw new Error('Aresta de parede fora dos limites.');
  }
  const wKey = wallKey(params.wall);
  const canPlaceWall = dest.openWalls.some((w) => wallKey(w) === wKey);
  if (!canPlaceWall) {
    throw new Error('A parede deve ser construída em uma aresta livre adjacente ao destino.');
  }

  nextWalls[wKey] = activePlayer.id;

  const nextPieces = state.pieces.map((p) =>
    p.id === piece.id ? { ...p, row: params.to.row, col: params.to.col } : p,
  );

  const fromCoord: Coord = { row: piece.row, col: piece.col };
  const dirLabel = formatWallDirection(params.to, params.wall);
  const breakPrefix = params.brokenWall ? 'Quebra + ' : '';
  const movePart = sameCoord(fromCoord, params.to)
    ? `${formatCoord(fromCoord)} (fixo)`
    : `${formatCoord(fromCoord)} → ${formatCoord(params.to)}`;

  const record: MoveRecord = {
    turnNumber: state.turnNumber,
    playerId: activePlayer.id,
    kind: 'turn',
    pieceId: piece.id,
    from: fromCoord,
    to: params.to,
    wall: params.wall,
    brokenWall: params.brokenWall,
    notation: `${breakPrefix}${movePart} | Parede ${dirLabel}`,
  };

  const updatedState: GameState = {
    ...state,
    pieces: nextPieces,
    walls: nextWalls,
    wallBreaksLeft: nextWallBreaksLeft,
    declinedFinalBreak: nextDeclined,
    history: [...state.history, record],
    lastWallKey: wKey,
    lastMovedPieceId: piece.id,
  };

  return advanceTurnOrEnd(updatedState, state.currentPlayerIndex);
}

/**
 * Quando todos os territórios já estão separados e o jogador atual decide
 * encerrar sem usar o seu Quebra-Parede restante.
 */
export function declineFinalWallBreak(state: GameState): GameState {
  if (state.phase !== 'playing' || !state.awaitingFinalBreakDecision) {
    return state;
  }
  const activePlayer = getActivePlayer(state);
  const nextState: GameState = {
    ...state,
    declinedFinalBreak: {
      ...state.declinedFinalBreak,
      [activePlayer.id]: true,
    },
  };
  return advanceTurnOrEnd(nextState, state.currentPlayerIndex);
}
