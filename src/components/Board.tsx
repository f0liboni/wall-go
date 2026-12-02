import React, { memo, useEffect, useMemo, useState } from 'react';
import {
  COL_LABELS,
  ROW_LABELS,
  buildCellRegionMap,
  coordKey,
  sameCoord,
  wallKey,
} from '../engine/board';
import {
  BOARD_SIZE,
  Coord,
  GameState,
  Piece,
  PlayerId,
  ReachableDestination,
  TerritoryRegion,
  WallEdge,
} from '../engine/types';
import { Translations } from '../utils/i18n';
import { getPlayerTheme } from '../utils/theme';

export type TurnSubPhase =
  | 'idle'
  | 'selecting-break-wall'
  | 'selecting-destination'
  | 'selecting-wall';

interface BoardProps {
  state: GameState;
  t: Translations;
  regions: TerritoryRegion[];
  subPhase: TurnSubPhase;
  isHumanTurn: boolean;
  selectedPieceId: string | null;
  pendingMoveCoord: Coord | null;
  pendingBrokenWall: WallEdge | null;
  reachableDestinations: ReachableDestination[];
  validWallOptions: WallEdge[];
  breakableWalls: { piece: Piece; edge: WallEdge }[];
  selectablePieceIds: Set<string>;
  onCellClick: (coord: Coord) => void;
  onWallClick: (wall: WallEdge) => void;
  onBreakWallClick: (piece: Piece, wall: WallEdge) => void;
}

const GRID_INDICES = Array.from({ length: BOARD_SIZE * 2 - 1 }, (_, i) => i);

export const Board: React.FC<BoardProps> = memo(({
  state,
  t,
  regions,
  subPhase,
  isHumanTurn,
  selectedPieceId,
  pendingMoveCoord,
  pendingBrokenWall,
  reachableDestinations,
  validWallOptions,
  breakableWalls,
  selectablePieceIds,
  onCellClick,
  onWallClick,
  onBreakWallClick,
}) => {
  const [hoveredCell, setHoveredCell] = useState<Coord | null>(null);
  const [hoveredWallKey, setHoveredWallKey] = useState<string | null>(null);

  useEffect(() => {
    setHoveredCell(null);
    setHoveredWallKey(null);
  }, [subPhase, isHumanTurn]);

  const cellRegionMap = useMemo(() => buildCellRegionMap(regions), [regions]);

  const activePlayerId: PlayerId =
    state.phase === 'setup'
      ? state.setupQueue[state.setupIndex]
      : state.config.players[state.currentPlayerIndex].id;

  const activeTheme = getPlayerTheme(state.config.players, activePlayerId);

  // Peças exibidas (com a peça selecionada já na posição de destino durante selecting-wall)
  const displayedPieces = useMemo(() => {
    if (subPhase === 'selecting-wall' && selectedPieceId && pendingMoveCoord) {
      return state.pieces.map((p) =>
        p.id === selectedPieceId
          ? { ...p, row: pendingMoveCoord.row, col: pendingMoveCoord.col }
          : p,
      );
    }
    return state.pieces;
  }, [state.pieces, subPhase, selectedPieceId, pendingMoveCoord]);

  const pieceByCell = useMemo(() => {
    const map = new Map<string, Piece>();
    for (const p of displayedPieces) {
      map.set(coordKey(p), p);
    }
    return map;
  }, [displayedPieces]);

  const reachableMap = useMemo(() => {
    const map = new Map<string, ReachableDestination>();
    for (const d of reachableDestinations) {
      map.set(coordKey(d.coord), d);
    }
    return map;
  }, [reachableDestinations]);

  const hoveredPathKeys = useMemo(() => {
    const set = new Set<string>();
    if (subPhase !== 'selecting-destination' || !hoveredCell) return set;
    const dest = reachableMap.get(coordKey(hoveredCell));
    if (!dest) return set;
    for (const step of dest.path) {
      set.add(coordKey(step));
    }
    return set;
  }, [subPhase, hoveredCell, reachableMap]);

  const validWallSet = useMemo(
    () => new Set(validWallOptions.map((w) => wallKey(w))),
    [validWallOptions],
  );

  const breakableMap = useMemo(() => {
    const map = new Map<string, { piece: Piece; edge: WallEdge }>();
    for (const item of breakableWalls) {
      map.set(wallKey(item.edge), item);
    }
    return map;
  }, [breakableWalls]);

  const brokenKey = pendingBrokenWall ? wallKey(pendingBrokenWall) : null;

  // Renderizamos uma grade CSS 13x13 onde índices pares = casas (0..6 -> 0,2,4,6,8,10,12)
  // e índices ímpares = canais de parede (horizontais, verticais e interseções/pilares).
  return (
    <div className="board-shell">
      {/* Coordenadas superiores (A-G) */}
      <div className="board-coords-top" aria-hidden="true">
        {COL_LABELS.map((label) => (
          <span key={label} className="coord-label">
            {label}
          </span>
        ))}
      </div>

      <div className="board-middle-row">
        {/* Coordenadas esquerdas (1-7) */}
        <div className="board-coords-left" aria-hidden="true">
          {ROW_LABELS.map((label) => (
            <span key={label} className="coord-label">
              {label}
            </span>
          ))}
        </div>

        {/* Grade arquitetônica 7x7 com canais de parede */}
        <div
          className={`board-grid ${isHumanTurn ? 'interactive' : 'waiting'}`}
          role="grid"
          aria-label={t.boardAria}
        >
          {GRID_INDICES.map((gr) =>
            GRID_INDICES.map((gc) => {
              const isCellRow = gr % 2 === 0;
              const isCellCol = gc % 2 === 0;

              // 1. CASA DO TABULEIRO
              if (isCellRow && isCellCol) {
                const row = gr / 2;
                const col = gc / 2;
                const coord: Coord = { row, col };
                const cKey = coordKey(coord);
                const piece = pieceByCell.get(cKey);
                const region = cellRegionMap.get(cKey);
                const dest = reachableMap.get(cKey);
                const isSetupPlaceable =
                  state.phase === 'setup' && isHumanTurn && !piece;
                const isReachable =
                  subPhase === 'selecting-destination' && isHumanTurn && !!dest;
                const isInHoveredPath = hoveredPathKeys.has(cKey);
                const isPieceSelectable =
                  isHumanTurn &&
                  state.phase === 'playing' &&
                  (subPhase === 'idle' || subPhase === 'selecting-destination') &&
                  !!piece &&
                  selectablePieceIds.has(piece.id);
                const isSelectedPieceCell =
                  !!piece && piece.id === selectedPieceId;
                const isOriginalOriginOfPending =
                  subPhase === 'selecting-wall' &&
                  selectedPieceId !== null &&
                  state.pieces.some(
                    (p) =>
                      p.id === selectedPieceId &&
                      sameCoord(p, coord) &&
                      (!pendingMoveCoord || !sameCoord(pendingMoveCoord, coord)),
                  );

                let cellStyleBg: string | undefined;
                let cellBorderColor: string | undefined;
                let regionClass = '';

                if (region?.status === 'claimed' && region.owner !== null) {
                  const t = getPlayerTheme(state.config.players, region.owner);
                  cellStyleBg = `linear-gradient(${t.territoryBg}, ${t.territoryBg}), linear-gradient(160deg, var(--wood-tile-light) 0%, var(--wood-tile-mid) 100%)`;
                  cellBorderColor = t.territoryBorder;
                  regionClass = 'cell-claimed';
                } else if (region?.status === 'neutral' && state.phase !== 'setup') {
                  regionClass = 'cell-neutral';
                }

                const pieceTheme = piece
                  ? getPlayerTheme(state.config.players, piece.playerId)
                  : null;

                const isHovered =
                  hoveredCell !== null && sameCoord(hoveredCell, coord);

                const clickable =
                  isSetupPlaceable || isReachable || isPieceSelectable;

                return (
                  <button
                    key={`cell-${row}-${col}`}
                    type="button"
                    className={[
                      'board-cell',
                      regionClass,
                      clickable ? 'is-clickable' : '',
                      isReachable ? 'is-reachable' : '',
                      isInHoveredPath ? 'is-path' : '',
                      isSetupPlaceable ? 'is-setup-target' : '',
                      isSelectedPieceCell ? 'is-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={{
                      backgroundImage: cellStyleBg,
                      borderColor: cellBorderColor,
                      ['--active-color' as string]: activeTheme.primary,
                      ['--active-glow' as string]: activeTheme.glow,
                    }}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse' && (isSetupPlaceable || isReachable)) {
                        setHoveredCell(coord);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType !== 'mouse') return;
                      setHoveredCell((prev) =>
                        prev && sameCoord(prev, coord) ? null : prev,
                      );
                    }}
                    onClick={() => onCellClick(coord)}
                    aria-label={t.cellAria(`${COL_LABELS[col]}${ROW_LABELS[row]}`)}
                  >
                    {/* Origem fantasma quando a peça já se moveu e falta colocar parede */}
                    {isOriginalOriginOfPending && (
                      <span
                        className="origin-ghost"
                        style={{ borderColor: activeTheme.primary }}
                      />
                    )}

                    {/* Ghost de posicionamento inicial */}
                    {isSetupPlaceable && isHovered && (
                      <span
                        className="piece-ghost"
                        style={{
                          background: activeTheme.primary,
                          boxShadow: `0 0 14px ${activeTheme.glow}`,
                        }}
                      />
                    )}

                    {/* Indicador de destino alcançável (0, 1 ou 2 passos) */}
                    {isReachable && !piece && (
                      <span
                        className={`reach-dot dist-${dest.distance}`}
                        style={{
                          backgroundColor: activeTheme.bright,
                          boxShadow: `0 0 10px ${activeTheme.glow}`,
                        }}
                      />
                    )}

                    {/* Indicador de "ficar parado (0 casas)" na própria peça selecionada */}
                    {isReachable && piece && piece.id === selectedPieceId && (
                      <span
                        className="stay-ring"
                        style={{ borderColor: activeTheme.bright }}
                        title={t.stayTitle}
                      />
                    )}

                    {/* Peça */}
                    {piece && pieceTheme && (
                      <span
                        className={[
                          'game-piece',
                          isSelectedPieceCell ? 'piece-selected' : '',
                          isPieceSelectable ? 'piece-selectable' : '',
                          piece.id === state.lastMovedPieceId ? 'piece-recent' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        style={{
                          ['--piece-primary' as string]: pieceTheme.primary,
                          ['--piece-bright' as string]: pieceTheme.bright,
                          ['--piece-deep' as string]: pieceTheme.deep,
                          ['--piece-glow' as string]: pieceTheme.glow,
                        }}
                      >
                        <span className="piece-core" />
                      </span>
                    )}
                  </button>
                );
              }

              // 2. CANAL DE PAREDE HORIZONTAL (entre linha gr/2 - 0.5 e gr/2 + 0.5)
              if (!isCellRow && isCellCol) {
                const row = (gr - 1) / 2;
                const col = gc / 2;
                const edge: WallEdge = { orientation: 'h', row, col };
                const wKey = wallKey(edge);
                const wallOwner =
                  wKey === brokenKey ? undefined : state.walls[wKey];
                const isPlaceable =
                  subPhase === 'selecting-wall' &&
                  isHumanTurn &&
                  validWallSet.has(wKey);
                const breakEntry =
                  subPhase === 'selecting-break-wall' && isHumanTurn
                    ? breakableMap.get(wKey)
                    : undefined;
                const isLastWall =
                  state.lastWallKey === wKey && wallOwner !== undefined;
                const isHovered = hoveredWallKey === wKey;

                const wallTheme =
                  wallOwner !== undefined
                    ? getPlayerTheme(state.config.players, wallOwner)
                    : null;

                return (
                  <div
                    key={`hwall-${row}-${col}`}
                    className={[
                      'wall-slot wall-slot-h',
                      wallOwner !== undefined ? 'has-wall' : '',
                      isPlaceable ? 'is-placeable' : '',
                      breakEntry ? 'is-breakable' : '',
                      isLastWall ? 'is-last-wall' : '',
                      isHovered ? 'is-hovered' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse' && (isPlaceable || breakEntry)) {
                        setHoveredWallKey(wKey);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType !== 'mouse') return;
                      setHoveredWallKey((prev) => (prev === wKey ? null : prev));
                    }}
                    onClick={() => {
                      if (isPlaceable) onWallClick(edge);
                      else if (breakEntry)
                        onBreakWallClick(breakEntry.piece, edge);
                    }}
                    role={isPlaceable || breakEntry ? 'button' : undefined}
                    tabIndex={isPlaceable || breakEntry ? 0 : undefined}
                    aria-label={
                      isPlaceable
                        ? t.placeWallHAria(`${COL_LABELS[col]}${ROW_LABELS[row]}-${ROW_LABELS[row + 1]}`)
                        : breakEntry
                          ? t.breakWallAria
                          : undefined
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isPlaceable) onWallClick(edge);
                        else if (breakEntry)
                          onBreakWallClick(breakEntry.piece, edge);
                      }
                    }}
                  >
                    {wallOwner !== undefined && wallTheme && (
                      <span
                        className="wall-beam wall-beam-h"
                        style={{
                          background: wallTheme.wallBg,
                          boxShadow: isLastWall
                            ? `0 0 14px ${wallTheme.wallGlow}`
                            : undefined,
                        }}
                      />
                    )}
                    {isPlaceable && (
                      <span
                        className="wall-preview wall-preview-h"
                        style={{
                          background: activeTheme.wallBg,
                          boxShadow: `0 0 12px ${activeTheme.wallGlow}`,
                        }}
                      />
                    )}
                  </div>
                );
              }

              // 3. CANAL DE PAREDE VERTICAL
              if (isCellRow && !isCellCol) {
                const row = gr / 2;
                const col = (gc - 1) / 2;
                const edge: WallEdge = { orientation: 'v', row, col };
                const wKey = wallKey(edge);
                const wallOwner =
                  wKey === brokenKey ? undefined : state.walls[wKey];
                const isPlaceable =
                  subPhase === 'selecting-wall' &&
                  isHumanTurn &&
                  validWallSet.has(wKey);
                const breakEntry =
                  subPhase === 'selecting-break-wall' && isHumanTurn
                    ? breakableMap.get(wKey)
                    : undefined;
                const isLastWall =
                  state.lastWallKey === wKey && wallOwner !== undefined;
                const isHovered = hoveredWallKey === wKey;

                const wallTheme =
                  wallOwner !== undefined
                    ? getPlayerTheme(state.config.players, wallOwner)
                    : null;

                return (
                  <div
                    key={`vwall-${row}-${col}`}
                    className={[
                      'wall-slot wall-slot-v',
                      wallOwner !== undefined ? 'has-wall' : '',
                      isPlaceable ? 'is-placeable' : '',
                      breakEntry ? 'is-breakable' : '',
                      isLastWall ? 'is-last-wall' : '',
                      isHovered ? 'is-hovered' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse' && (isPlaceable || breakEntry)) {
                        setHoveredWallKey(wKey);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType !== 'mouse') return;
                      setHoveredWallKey((prev) => (prev === wKey ? null : prev));
                    }}
                    onClick={() => {
                      if (isPlaceable) onWallClick(edge);
                      else if (breakEntry)
                        onBreakWallClick(breakEntry.piece, edge);
                    }}
                    role={isPlaceable || breakEntry ? 'button' : undefined}
                    tabIndex={isPlaceable || breakEntry ? 0 : undefined}
                    aria-label={
                      isPlaceable
                        ? t.placeWallVAria(`${COL_LABELS[col]}-${COL_LABELS[col + 1]}${ROW_LABELS[row]}`)
                        : breakEntry
                          ? t.breakWallAria
                          : undefined
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isPlaceable) onWallClick(edge);
                        else if (breakEntry)
                          onBreakWallClick(breakEntry.piece, edge);
                      }
                    }}
                  >
                    {wallOwner !== undefined && wallTheme && (
                      <span
                        className="wall-beam wall-beam-v"
                        style={{
                          background: wallTheme.wallBg,
                          boxShadow: isLastWall
                            ? `0 0 14px ${wallTheme.wallGlow}`
                            : undefined,
                        }}
                      />
                    )}
                    {isPlaceable && (
                      <span
                        className="wall-preview wall-preview-v"
                        style={{
                          background: activeTheme.wallBg,
                          boxShadow: `0 0 12px ${activeTheme.wallGlow}`,
                        }}
                      />
                    )}
                  </div>
                );
              }

              // 4. INTERSEÇÃO / PILAR
              const r = (gr - 1) / 2;
              const c = (gc - 1) / 2;
              const hasAdjWall =
                state.walls[`h:${r}:${c}`] !== undefined ||
                state.walls[`h:${r}:${c + 1}`] !== undefined ||
                state.walls[`v:${r}:${c}`] !== undefined ||
                state.walls[`v:${r + 1}:${c}`] !== undefined;

              return (
                <div
                  key={`pillar-${gr}-${gc}`}
                  className={`board-pillar ${hasAdjWall ? 'pillar-lit' : ''}`}
                  aria-hidden="true"
                />
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
});
