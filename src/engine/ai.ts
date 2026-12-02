import {
  analyzeTerritories,
  getBreakableWallsForPlayer,
  getPieceAt,
  getReachableDestinations,
  wallKey,
} from './board';
import { executeTurn, getActivePlayer } from './game';
import {
  BOARD_SIZE,
  Coord,
  Difficulty,
  FullTurnAction,
  GameState,
  Piece,
  PlayerId,
  WallEdge,
} from './types';

const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

function cellIdx(r: number, c: number): number {
  return r * BOARD_SIZE + c;
}

/**
 * Avalia o tabuleiro do ponto de vista de `me` usando:
 * 1. Território já conquistado (exato, incluindo maior território único)
 * 2. Controle de Voronoi (BFS multi-fonte) em regiões disputadas
 * 3. Mobilidade e dispersão de peças
 */
export function evaluatePosition(
  pieces: Piece[],
  walls: Record<string, PlayerId>,
  me: PlayerId,
  allPlayers: PlayerId[],
): number {
  // Pré-computa matriz de bloqueios rápidos por célula (bitmask N=1, S=2, E=4, W=8)
  const blocked = new Uint8Array(CELL_COUNT);
  for (const key in walls) {
    const orient = key.charCodeAt(0); // 'h'=104, 'v'=118
    let r: number;
    let c: number;
    if (key.length === 5) {
      r = key.charCodeAt(2) - 48;
      c = key.charCodeAt(4) - 48;
    } else {
      const parts = key.split(':');
      r = Number(parts[1]);
      c = Number(parts[2]);
    }
    const idx = r * BOARD_SIZE + c;
    if (orient === 104) {
      // horizontal entre (r, c) e (r+1, c)
      blocked[idx] |= 2; // S
      blocked[idx + BOARD_SIZE] |= 1; // N
    } else {
      // vertical entre (r, c) e (r, c+1)
      blocked[idx] |= 4; // E
      blocked[idx + 1] |= 8; // W
    }
  }

  // Mapa célula -> playerId da peça (-1 se vazia)
  const pieceOwner = new Int8Array(CELL_COUNT).fill(-1);
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    pieceOwner[p.row * BOARD_SIZE + p.col] = p.playerId;
  }

  // 1. Componentes conectados (territórios) sem alocar arrays por componente
  const compId = new Int8Array(CELL_COUNT).fill(-1);
  const queue = new Int8Array(CELL_COUNT);
  const compSize = new Int8Array(CELL_COUNT);
  const compOwnerMask = new Uint8Array(CELL_COUNT);
  let numComps = 0;

  for (let i = 0; i < CELL_COUNT; i++) {
    if (compId[i] !== -1) continue;
    const cid = numComps++;
    let size = 0;
    let mask = 0;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    compId[i] = cid;

    while (head < tail) {
      const cur = queue[head++];
      size++;
      const po = pieceOwner[cur];
      if (po !== -1) mask |= 1 << po;

      const r = (cur / BOARD_SIZE) | 0;
      const c = cur % BOARD_SIZE;
      const b = blocked[cur];

      if (r > 0 && !(b & 1)) {
        const n = cur - BOARD_SIZE;
        if (compId[n] === -1) {
          compId[n] = cid;
          queue[tail++] = n;
        }
      }
      if (r < BOARD_SIZE - 1 && !(b & 2)) {
        const n = cur + BOARD_SIZE;
        if (compId[n] === -1) {
          compId[n] = cid;
          queue[tail++] = n;
        }
      }
      if (c < BOARD_SIZE - 1 && !(b & 4)) {
        const n = cur + 1;
        if (compId[n] === -1) {
          compId[n] = cid;
          queue[tail++] = n;
        }
      }
      if (c > 0 && !(b & 8)) {
        const n = cur - 1;
        if (compId[n] === -1) {
          compId[n] = cid;
          queue[tail++] = n;
        }
      }
    }

    compSize[cid] = size;
    compOwnerMask[cid] = mask;
  }

  const claimedTotal = new Int16Array(4);
  const claimedMax = new Int16Array(4);
  const compIsContested = new Uint8Array(numComps);
  let hasContested = false;

  for (let cid = 0; cid < numComps; cid++) {
    const mask = compOwnerMask[cid];
    if (mask === 0) continue; // neutro
    const size = compSize[cid];
    // Verifica se exatamente 1 bit está ligado (potência de 2)
    if ((mask & (mask - 1)) === 0) {
      let owner = 0;
      let m = mask;
      while (m > 1) {
        m >>= 1;
        owner++;
      }
      claimedTotal[owner] += size;
      if (size > claimedMax[owner]) claimedMax[owner] = size;
    } else {
      hasContested = true;
      compIsContested[cid] = 1;
    }
  }

  const isContestedCell = new Uint8Array(CELL_COUNT);
  if (hasContested) {
    for (let i = 0; i < CELL_COUNT; i++) {
      if (compIsContested[compId[i]]) {
        isContestedCell[i] = 1;
      }
    }
  }

  // Se o jogo já acabou (sem regiões disputadas), retorna pontuação terminal exata
  if (!hasContested) {
    let bestOppTotal = -1;
    let bestOppMax = -1;
    for (const pid of allPlayers) {
      if (pid === me) continue;
      if (
        claimedTotal[pid] > bestOppTotal ||
        (claimedTotal[pid] === bestOppTotal && claimedMax[pid] > bestOppMax)
      ) {
        bestOppTotal = claimedTotal[pid];
        bestOppMax = claimedMax[pid];
      }
    }
    const diff = claimedTotal[me] - bestOppTotal;
    if (diff > 0) return 10000 + diff * 100 + claimedMax[me] * 5;
    if (diff < 0) return -10000 + diff * 100;
    const maxDiff = claimedMax[me] - bestOppMax;
    if (maxDiff > 0) return 5000 + maxDiff * 50;
    if (maxDiff < 0) return -5000 + maxDiff * 50;
    return 0;
  }

  // 2. Voronoi multi-fonte nas células disputadas
  const dist = new Int8Array(CELL_COUNT).fill(127);
  const vorOwner = new Int8Array(CELL_COUNT).fill(-1); // -2 = empate
  let vHead = 0;
  let vTail = 0;

  for (const p of pieces) {
    const idx = cellIdx(p.row, p.col);
    if (!isContestedCell[idx]) continue;
    dist[idx] = 0;
    vorOwner[idx] = p.playerId;
    queue[vTail++] = idx;
  }

  while (vHead < vTail) {
    const cur = queue[vHead++];
    const nextD = dist[cur] + 1;
    const curO = vorOwner[cur];
    const r = (cur / BOARD_SIZE) | 0;
    const c = cur % BOARD_SIZE;
    const b = blocked[cur];

    if (r > 0 && !(b & 1)) {
      const n = cur - BOARD_SIZE;
      if (isContestedCell[n]) {
        if (dist[n] > nextD) {
          dist[n] = nextD;
          vorOwner[n] = curO;
          queue[vTail++] = n;
        } else if (dist[n] === nextD && vorOwner[n] !== curO) {
          vorOwner[n] = -2;
        }
      }
    }
    if (r < BOARD_SIZE - 1 && !(b & 2)) {
      const n = cur + BOARD_SIZE;
      if (isContestedCell[n]) {
        if (dist[n] > nextD) {
          dist[n] = nextD;
          vorOwner[n] = curO;
          queue[vTail++] = n;
        } else if (dist[n] === nextD && vorOwner[n] !== curO) {
          vorOwner[n] = -2;
        }
      }
    }
    if (c < BOARD_SIZE - 1 && !(b & 4)) {
      const n = cur + 1;
      if (isContestedCell[n]) {
        if (dist[n] > nextD) {
          dist[n] = nextD;
          vorOwner[n] = curO;
          queue[vTail++] = n;
        } else if (dist[n] === nextD && vorOwner[n] !== curO) {
          vorOwner[n] = -2;
        }
      }
    }
    if (c > 0 && !(b & 8)) {
      const n = cur - 1;
      if (isContestedCell[n]) {
        if (dist[n] > nextD) {
          dist[n] = nextD;
          vorOwner[n] = curO;
          queue[vTail++] = n;
        } else if (dist[n] === nextD && vorOwner[n] !== curO) {
          vorOwner[n] = -2;
        }
      }
    }
  }

  let score = 0;

  // Peso forte para território já garantido
  let bestOppClaimed = 0;
  let otherOppClaimed = 0;
  for (const pid of allPlayers) {
    if (pid === me) continue;
    if (claimedTotal[pid] > bestOppClaimed) {
      otherOppClaimed += bestOppClaimed;
      bestOppClaimed = claimedTotal[pid];
    } else {
      otherOppClaimed += claimedTotal[pid];
    }
  }

  score += claimedTotal[me] * 22 + claimedMax[me] * 2.5;
  score -= bestOppClaimed * 22 + otherOppClaimed * 10;

  // Peso para influência Voronoi
  let myVor = 0;
  let oppVor = 0;
  for (let i = 0; i < CELL_COUNT; i++) {
    if (!isContestedCell[i]) continue;
    const vo = vorOwner[i];
    if (vo === me) {
      myVor += dist[i] <= 2 ? 1.15 : 0.9;
    } else if (vo >= 0) {
      oppVor += dist[i] <= 2 ? 1.15 : 0.9;
    }
  }
  const oppScale = allPlayers.length === 2 ? 6.5 : 4.2;
  score += myVor * 6.5 - oppVor * oppScale;

  // 3. Mobilidade das peças em regiões disputadas
  for (const p of pieces) {
    const idx = cellIdx(p.row, p.col);
    if (!isContestedCell[idx]) continue;
    const r = p.row;
    const c = p.col;
    const b = blocked[idx];
    let exits = 0;
    if (r > 0 && !(b & 1) && pieceOwner[idx - BOARD_SIZE] === -1) exits++;
    if (r < BOARD_SIZE - 1 && !(b & 2) && pieceOwner[idx + BOARD_SIZE] === -1) exits++;
    if (c < BOARD_SIZE - 1 && !(b & 4) && pieceOwner[idx + 1] === -1) exits++;
    if (c > 0 && !(b & 8) && pieceOwner[idx - 1] === -1) exits++;

    const mobVal = exits === 0 ? -5 : exits === 1 ? -1.5 : exits * 0.9;
    if (p.playerId === me) {
      score += mobVal;
    } else {
      score -= mobVal * (allPlayers.length === 2 ? 0.8 : 0.45);
    }
  }

  return score;
}

/**
 * Gera todas as ações legais de movimento + construção de parede para um jogador.
 */
function generateAllActions(
  playerId: PlayerId,
  pieces: Piece[],
  walls: Record<string, PlayerId>,
): FullTurnAction[] {
  const actions: FullTurnAction[] = [];
  const myPieces = pieces.filter((p) => p.playerId === playerId);

  for (const piece of myPieces) {
    const destinations = getReachableDestinations(piece, pieces, walls);
    for (const dest of destinations) {
      for (const wall of dest.openWalls) {
        actions.push({
          pieceId: piece.id,
          to: dest.coord,
          wall,
        });
      }
    }
  }
  return actions;
}

function applyActionLightweight(
  pieces: Piece[],
  walls: Record<string, PlayerId>,
  playerId: PlayerId,
  action: FullTurnAction,
): { pieces: Piece[]; walls: Record<string, PlayerId> } {
  const nextPieces = pieces.map((p) =>
    p.id === action.pieceId ? { ...p, row: action.to.row, col: action.to.col } : p,
  );
  const nextWalls = { ...walls };
  if (action.brokenWall) {
    delete nextWalls[wallKey(action.brokenWall)];
  }
  nextWalls[wallKey(action.wall)] = playerId;
  return { pieces: nextPieces, walls: nextWalls };
}

/**
 * Escolhe onde posicionar uma peça inicial durante a fase de setup.
 */
export function chooseAIInitialPlacement(
  state: GameState,
  difficulty: Difficulty,
): Coord {
  const player = getActivePlayer(state);
  const allPlayers = state.config.players.map((p) => p.id);
  const emptyCells: Coord[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (!getPieceAt(state.pieces, { row: r, col: c })) {
        emptyCells.push({ row: r, col: c });
      }
    }
  }

  if (difficulty === 'easy' && Math.random() < 0.35) {
    // Escolhe entre casas internas razoáveis
    const inner = emptyCells.filter(
      (cell) => cell.row >= 1 && cell.row <= 5 && cell.col >= 1 && cell.col <= 5,
    );
    const pool = inner.length > 0 ? inner : emptyCells;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const scored = emptyCells.map((coord) => {
    const simulatedPieces: Piece[] = [
      ...state.pieces,
      { id: 'sim', playerId: player.id, row: coord.row, col: coord.col },
    ];
    let val = evaluatePosition(simulatedPieces, state.walls, player.id, allPlayers);

    // Bônus posicional: evitar bordas extremas e evitar colar em peça própria
    const distFromCenter = Math.abs(coord.row - 3) + Math.abs(coord.col - 3);
    val -= distFromCenter * 1.4;
    if (coord.row === 0 || coord.row === 6 || coord.col === 0 || coord.col === 6) {
      val -= 4.5;
    }

    for (const p of state.pieces) {
      const md = Math.abs(p.row - coord.row) + Math.abs(p.col - coord.col);
      if (p.playerId === player.id && md <= 2) {
        val -= (3 - md) * 4;
      }
    }

    // Pequeno ruído para variedade entre partidas
    val += Math.random() * (difficulty === 'hard' ? 0.6 : 2.5);
    return { coord, val };
  });

  scored.sort((a, b) => b.val - a.val);
  return scored[0].coord;
}

/**
 * Escolhe o turno da IA (movimento + parede + eventual quebra-parede).
 * Retorna `null` apenas quando está em `awaitingFinalBreakDecision` e decide encerrar a partida.
 */
export function chooseAITurn(
  state: GameState,
  difficulty: Difficulty,
): FullTurnAction | null {
  const activePlayer = getActivePlayer(state);
  const me = activePlayer.id;
  const allPlayers = state.config.players.map((p) => p.id);

  // Caso especial: territórios já separados, IA decide se vale a pena usar Quebra-Parede
  if (state.awaitingFinalBreakDecision) {
    const baseScore = evaluatePosition(state.pieces, state.walls, me, allPlayers);
    // Se já está ganhando com folga, encerra imediatamente!
    if (baseScore > 0) return null;

    const breakAction = findBestWallBreakAction(state, me, allPlayers, baseScore + 15);
    return breakAction; // se null, encerra a partida
  }

  const actions = generateAllActions(me, state.pieces, state.walls);
  if (actions.length === 0) return null;

  // Avalia todos os lances em 1-ply
  const scored = actions.map((action) => {
    const next = applyActionLightweight(state.pieces, state.walls, me, action);
    const val = evaluatePosition(next.pieces, next.walls, me, allPlayers);
    return { action, val, next };
  });

  scored.sort((a, b) => b.val - a.val);

  if (difficulty === 'easy') {
    const topK = Math.min(scored.length, Math.max(4, Math.floor(scored.length * 0.25)));
    const pick = scored[Math.floor(Math.random() * topK)];
    return pick.action;
  }

  let bestAction = scored[0].action;
  let bestVal = scored[0].val;

  if (difficulty === 'medium') {
    // Entre os top 3 muito próximos, escolhe com leve variação
    const close = scored.slice(0, 3).filter((s) => s.val >= bestVal - 1.2);
    bestAction = close[Math.floor(Math.random() * close.length)].action;
  } else {
    // Hard: busca 2-ply nos top 12 candidatos contra a melhor resposta do próximo adversário
    const candidates = scored.slice(0, Math.min(12, scored.length));
    const nextPlayerIdx = (state.currentPlayerIndex + 1) % state.config.players.length;
    const oppId = state.config.players[nextPlayerIdx].id;

    let bestTwoPly = -Infinity;

    for (const cand of candidates) {
      // Se já é vitória terminal imediata, escolhe logo
      if (cand.val >= 9000) {
        return cand.action;
      }

      const regionsAfter = analyzeTerritories(cand.next.pieces, cand.next.walls);
      const stillContested = regionsAfter.some((r) => r.status === 'contested');
      if (!stillContested) {
        if (cand.val > bestTwoPly) {
          bestTwoPly = cand.val;
          bestAction = cand.action;
        }
        continue;
      }

      const oppActions = generateAllActions(oppId, cand.next.pieces, cand.next.walls);
      if (oppActions.length === 0) {
        if (cand.val > bestTwoPly) {
          bestTwoPly = cand.val;
          bestAction = cand.action;
        }
        continue;
      }

      // Adversário busca maximizar sua própria avaliação (ou minimizar a nossa em 2P)
      let worstForMe = Infinity;
      let bestOppScore = -Infinity;

      for (const oppAct of oppActions) {
        const afterOpp = applyActionLightweight(
          cand.next.pieces,
          cand.next.walls,
          oppId,
          oppAct,
        );
        if (allPlayers.length === 2) {
          const valForMe = evaluatePosition(afterOpp.pieces, afterOpp.walls, me, allPlayers);
          if (valForMe < worstForMe) {
            worstForMe = valForMe;
            // Alpha-beta cutoff!
            if (worstForMe <= bestTwoPly) break;
          }
        } else {
          const oppVal = evaluatePosition(afterOpp.pieces, afterOpp.walls, oppId, allPlayers);
          if (oppVal > bestOppScore) {
            bestOppScore = oppVal;
            worstForMe = evaluatePosition(afterOpp.pieces, afterOpp.walls, me, allPlayers);
          }
        }
      }

      const finalScore = worstForMe + Math.random() * 0.25;
      if (finalScore > bestTwoPly) {
        bestTwoPly = finalScore;
        bestAction = cand.action;
      }
    }
    bestVal = bestTwoPly;
  }

  // Verifica se vale a pena usar Quebra-Parede (apenas se habilitado, disponível e traz ganho expressivo)
  if (state.wallBreaksLeft[me] > 0) {
    const threshold = bestVal + (difficulty === 'hard' ? 32 : 45);
    const breakAct = findBestWallBreakAction(state, me, allPlayers, threshold);
    if (breakAct) {
      return breakAct;
    }
  }

  return bestAction;
}

function findBestWallBreakAction(
  state: GameState,
  me: PlayerId,
  allPlayers: PlayerId[],
  minRequiredScore: number,
): FullTurnAction | null {
  const breakables = getBreakableWallsForPlayer(me, state.pieces, state.walls);
  if (breakables.length === 0) return null;

  let bestBreakAction: FullTurnAction | null = null;
  let bestBreakScore = minRequiredScore;

  for (const { piece, edge } of breakables) {
    const tempWalls = { ...state.walls };
    delete tempWalls[wallKey(edge)];
    const dests = getReachableDestinations(piece, state.pieces, tempWalls);

    for (const dest of dests) {
      for (const wall of dest.openWalls) {
        // Evita quebrar e recolocar exatamente a mesma parede no mesmo turno
        if (wallKey(wall) === wallKey(edge)) continue;
        const action: FullTurnAction = {
          pieceId: piece.id,
          to: dest.coord,
          wall,
          brokenWall: edge,
        };
        const next = applyActionLightweight(state.pieces, state.walls, me, action);
        const val = evaluatePosition(next.pieces, next.walls, me, allPlayers);
        if (val > bestBreakScore) {
          bestBreakScore = val;
          bestBreakAction = action;
        }
      }
    }
  }

  // Valida que o engine aceita o lance
  if (bestBreakAction) {
    try {
      executeTurn(state, bestBreakAction);
      return bestBreakAction;
    } catch {
      return null;
    }
  }
  return null;
}

export type { WallEdge };
