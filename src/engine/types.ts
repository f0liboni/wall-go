export const BOARD_SIZE = 7;

export type PlayerId = 0 | 1 | 2 | 3;

export type Difficulty = 'easy' | 'medium' | 'hard';

export type SetupVariant = 'devils-plan' | 'free-draft';

export interface PlayerConfig {
  id: PlayerId;
  name: string;
  isAI: boolean;
  aiDifficulty: Difficulty;
  colorKey: 'amber' | 'cyan' | 'rose' | 'emerald';
}

export interface GameConfig {
  players: PlayerConfig[];
  setupVariant: SetupVariant;
  wallBreakEnabled: boolean;
  turnTimeSeconds: number | null; // null = sem limite
}

export interface Coord {
  row: number;
  col: number;
}

export type WallOrientation = 'h' | 'v';

/**
 * Representa uma aresta interna do tabuleiro 7x7:
 * - orientation 'h': linha horizontal entre (row, col) e (row + 1, col), row ∈ [0..5], col ∈ [0..6]
 * - orientation 'v': linha vertical entre (row, col) e (row, col + 1), row ∈ [0..6], col ∈ [0..5]
 */
export interface WallEdge {
  orientation: WallOrientation;
  row: number;
  col: number;
}

export interface Piece {
  id: string;
  playerId: PlayerId;
  row: number;
  col: number;
}

export type GamePhase = 'setup' | 'playing' | 'gameover';

export interface TerritoryRegion {
  id: number;
  cells: Coord[];
  pieceIds: string[];
  playerIds: PlayerId[];
  owner: PlayerId | null;
  status: 'claimed' | 'contested' | 'neutral';
}

export interface PlayerScore {
  playerId: PlayerId;
  totalSquares: number;
  largestTerritory: number;
  regionSizes: number[];
}

export interface MoveRecord {
  turnNumber: number;
  playerId: PlayerId;
  kind: 'place' | 'turn';
  pieceId: string;
  from?: Coord;
  to: Coord;
  wall?: WallEdge;
  brokenWall?: WallEdge;
  notation: string;
}

export interface GameState {
  config: GameConfig;
  phase: GamePhase;
  pieces: Piece[];
  /** Mapa wallKey -> playerId de quem construiu a parede */
  walls: Record<string, PlayerId>;
  /** Ordem de posicionamento inicial (draft serpente) */
  setupQueue: PlayerId[];
  setupIndex: number;
  /** Índice do jogador atual (em config.players) */
  currentPlayerIndex: number;
  turnNumber: number;
  /** Quantidade restante de Quebra-Parede por jogador */
  wallBreaksLeft: Record<PlayerId, number>;
  /** Jogadores que optaram por não usar o Quebra-Parede quando o tabuleiro foi separado */
  declinedFinalBreak: Record<PlayerId, boolean>;
  /** Se verdadeiro, não há regiões disputadas, mas o jogador atual pode quebrar uma parede ou encerrar */
  awaitingFinalBreakDecision: boolean;
  history: MoveRecord[];
  lastWallKey: string | null;
  lastMovedPieceId: string | null;
  winnerIds: PlayerId[];
  isDraw: boolean;
  /** Motivo do empate ou vitória */
  winReason: 'territory' | 'tiebreaker' | 'draw' | null;
}

export interface ReachableDestination {
  coord: Coord;
  distance: 0 | 1 | 2;
  path: Coord[];
  openWalls: WallEdge[];
}

export interface FullTurnAction {
  pieceId: string;
  to: Coord;
  wall: WallEdge;
  brokenWall?: WallEdge;
}
