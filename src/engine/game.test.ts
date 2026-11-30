import { describe, expect, it } from 'vitest';
import { chooseAIInitialPlacement, chooseAITurn } from './ai';
import {
  analyzeTerritories,
  computeScores,
  getReachableDestinations,
  wallKey,
} from './board';
import {
  createDefaultConfig,
  createInitialGameState,
  declineFinalWallBreak,
  executeTurn,
  placeInitialPiece,
} from './game';
import { GameState, Piece, PlayerId } from './types';

describe('Wall Go Rules Engine', () => {
  it('sets up Devil\'s Plan 2P mode with 4 pre-placed pieces and snake draft for remaining 4', () => {
    const config = createDefaultConfig(2, false);
    let state = createInitialGameState(config);

    expect(state.phase).toBe('setup');
    expect(state.pieces).toHaveLength(4);
    expect(state.setupQueue).toEqual([0, 1, 1, 0]);

    state = placeInitialPiece(state, { row: 3, col: 3 });
    expect(state.setupIndex).toBe(1);
    expect(state.pieces[state.pieces.length - 1].playerId).toBe(0);

    state = placeInitialPiece(state, { row: 3, col: 2 });
    expect(state.pieces[state.pieces.length - 1].playerId).toBe(1);

    state = placeInitialPiece(state, { row: 3, col: 4 });
    expect(state.pieces[state.pieces.length - 1].playerId).toBe(1);

    state = placeInitialPiece(state, { row: 2, col: 3 });
    expect(state.pieces[state.pieces.length - 1].playerId).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.pieces).toHaveLength(8);
  });

  it('computes 0, 1, and 2-step orthogonal and L-shape moves respecting walls and pieces', () => {
    const pieces: Piece[] = [
      { id: 'p0-0', playerId: 0, row: 3, col: 3 },
      { id: 'p1-0', playerId: 1, row: 3, col: 4 }, // blocks right
    ];
    const walls: Record<string, PlayerId> = {
      // block up from (3,3)
      [wallKey({ orientation: 'h', row: 2, col: 3 })]: 1,
    };

    const dests = getReachableDestinations(pieces[0], pieces, walls);
    const coords = new Set(dests.map((d) => `${d.coord.row},${d.coord.col}`));

    expect(coords.has('3,3')).toBe(true); // 0 steps
    expect(coords.has('2,3')).toBe(false); // blocked by wall
    expect(coords.has('3,4')).toBe(false); // blocked by piece
    expect(coords.has('3,5')).toBe(false); // cannot jump over piece
    expect(coords.has('4,3')).toBe(true); // 1 step down
    expect(coords.has('5,3')).toBe(true); // 2 steps down
    expect(coords.has('4,4')).toBe(true); // L-shape down then right
    expect(coords.has('2,2')).toBe(true); // L-shape left then up
  });

  it('detects isolated territories and triggers game over with tiebreaker', () => {
    const config = createDefaultConfig(2, false);
    const state: GameState = {
      ...createInitialGameState(config),
      phase: 'playing',
      pieces: [
        { id: 'p0-0', playerId: 0, row: 0, col: 0 },
        { id: 'p1-0', playerId: 1, row: 0, col: 1 },
      ],
      walls: {
        // Wall off (0,0) on the bottom; only right edge (v:0:0) remains open
        [wallKey({ orientation: 'h', row: 0, col: 0 })]: 0,
      },
    };

    // P0 stays at (0,0) and places wall v:0:0 separating (0,0) from the rest (48 squares)
    const after = executeTurn(state, {
      pieceId: 'p0-0',
      to: { row: 0, col: 0 },
      wall: { orientation: 'v', row: 0, col: 0 },
    });

    expect(after.phase).toBe('gameover');
    expect(after.winnerIds).toEqual([1]);
    expect(after.isDraw).toBe(false);

    const regions = analyzeTerritories(after.pieces, after.walls);
    const scores = computeScores(regions, [0, 1]);
    expect(scores.find((s) => s.playerId === 0)?.totalSquares).toBe(1);
    expect(scores.find((s) => s.playerId === 1)?.totalSquares).toBe(48);
  });

  it('resolves equal total score using largest single territory tiebreaker', () => {
    const config = createDefaultConfig(2, false);
    // Construct a board where P0 has 2+2 = 4 squares, P1 has 4 squares in 1 region, rest neutral
    // P0 at (0,0)-(0,1) [size 2] and (6,0)-(6,1) [size 2]
    // P1 at (0,5)-(0,6)-(1,5)-(1,6) [size 4]
    const walls: Record<string, PlayerId> = {
      // Seal (0,0)-(0,1)
      [wallKey({ orientation: 'h', row: 0, col: 0 })]: 0,
      [wallKey({ orientation: 'h', row: 0, col: 1 })]: 0,
      [wallKey({ orientation: 'v', row: 0, col: 1 })]: 0,
      // Seal (6,0)-(6,1) except right edge (will place v:6:1 to finish)
      [wallKey({ orientation: 'h', row: 5, col: 0 })]: 0,
      [wallKey({ orientation: 'h', row: 5, col: 1 })]: 0,
      // Seal P1's 2x2 corner (0,5)-(1,6)
      [wallKey({ orientation: 'v', row: 0, col: 4 })]: 1,
      [wallKey({ orientation: 'v', row: 1, col: 4 })]: 1,
      [wallKey({ orientation: 'h', row: 1, col: 5 })]: 1,
      [wallKey({ orientation: 'h', row: 1, col: 6 })]: 1,
    };

    const state: GameState = {
      ...createInitialGameState(config),
      phase: 'playing',
      pieces: [
        { id: 'p0-0', playerId: 0, row: 0, col: 0 },
        { id: 'p0-1', playerId: 0, row: 6, col: 1 },
        { id: 'p1-0', playerId: 1, row: 0, col: 6 },
      ],
      walls,
    };

    // P0 closes v:6:1 -> both have 4 total squares, P1 has largest single = 4 vs P0 = 2
    const after = executeTurn(state, {
      pieceId: 'p0-1',
      to: { row: 6, col: 1 },
      wall: { orientation: 'v', row: 6, col: 1 },
    });

    expect(after.phase).toBe('gameover');
    expect(after.winnerIds).toEqual([1]);
    expect(after.winReason).toBe('tiebreaker');
  });

  it('supports Wall Break in 3-player mode and final break decision', () => {
    const config = createDefaultConfig(3, false);
    const state: GameState = {
      ...createInitialGameState(config),
      phase: 'playing',
      pieces: [
        { id: 'p0-0', playerId: 0, row: 0, col: 0 },
        { id: 'p1-0', playerId: 1, row: 0, col: 1 },
        { id: 'p2-0', playerId: 2, row: 6, col: 6 },
      ],
      walls: {
        [wallKey({ orientation: 'h', row: 0, col: 0 })]: 0,
        // Isolate P2 at (6,6)
        [wallKey({ orientation: 'h', row: 5, col: 6 })]: 2,
        [wallKey({ orientation: 'v', row: 6, col: 5 })]: 2,
      },
    };

    // P0 places v:0:0 isolating all 3 players
    let after = executeTurn(state, {
      pieceId: 'p0-0',
      to: { row: 0, col: 0 },
      wall: { orientation: 'v', row: 0, col: 0 },
    });

    // Since players still have wall breaks, it awaits final break decision
    expect(after.phase).toBe('playing');
    expect(after.awaitingFinalBreakDecision).toBe(true);

    // Players decline final break -> game ends
    after = declineFinalWallBreak(after);
    after = declineFinalWallBreak(after);
    after = declineFinalWallBreak(after);
    expect(after.phase).toBe('gameover');
  });

  it('plays a complete AI vs AI match cleanly to gameover', () => {
    const config = createDefaultConfig(2, true);
    config.players[0].isAI = true;
    config.players[0].aiDifficulty = 'medium';
    config.players[1].aiDifficulty = 'hard';

    let state = createInitialGameState(config);
    let safety = 0;

    while (state.phase === 'setup' && safety < 20) {
      const coord = chooseAIInitialPlacement(state, 'medium');
      state = placeInitialPiece(state, coord);
      safety++;
    }
    expect(state.phase).toBe('playing');

    while (state.phase === 'playing' && safety < 120) {
      const diff = state.config.players[state.currentPlayerIndex].aiDifficulty;
      const action = chooseAITurn(state, diff);
      if (action === null) {
        state = declineFinalWallBreak(state);
      } else {
        state = executeTurn(state, action);
      }
      safety++;
    }

    expect(state.phase).toBe('gameover');
    expect(state.winnerIds.length).toBeGreaterThan(0);
  });
});
