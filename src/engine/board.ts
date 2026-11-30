import {
  BOARD_SIZE,
  Coord,
  Piece,
  PlayerId,
  PlayerScore,
  ReachableDestination,
  TerritoryRegion,
  WallEdge,
} from './types';

export const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;
export const ROW_LABELS = ['1', '2', '3', '4', '5', '6', '7'] as const;

export function coordKey(c: Coord): string {
  return `${c.row},${c.col}`;
}

export function sameCoord(a: Coord, b: Coord): boolean {
  return a.row === b.row && a.col === b.col;
}

export function formatCoord(c: Coord): string {
  return `${COL_LABELS[c.col]}${ROW_LABELS[c.row]}`;
}

export function wallKey(w: WallEdge): string {
  return `${w.orientation}:${w.row}:${w.col}`;
}

export function parseWallKey(key: string): WallEdge {
  const [orientation, r, c] = key.split(':');
  return {
    orientation: orientation as 'h' | 'v',
    row: Number(r),
    col: Number(c),
  };
}

export function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

export function isValidWallEdge(w: WallEdge): boolean {
  if (w.orientation === 'h') {
    return w.row >= 0 && w.row < BOARD_SIZE - 1 && w.col >= 0 && w.col < BOARD_SIZE;
  }
  return w.row >= 0 && w.row < BOARD_SIZE && w.col >= 0 && w.col < BOARD_SIZE - 1;
}

export function edgeBetween(a: Coord, b: Coord): WallEdge | null {
  const dr = b.row - a.row;
  const dc = b.col - a.col;
  if (Math.abs(dr) + Math.abs(dc) !== 1) return null;
  if (dr === 1) return { orientation: 'h', row: a.row, col: a.col };
  if (dr === -1) return { orientation: 'h', row: b.row, col: b.col };
  if (dc === 1) return { orientation: 'v', row: a.row, col: a.col };
  return { orientation: 'v', row: a.row, col: b.col };
}

export interface AdjacentEdgeInfo {
  dir: 'N' | 'S' | 'L' | 'O';
  edge: WallEdge;
  neighbor: Coord;
}

export function getAdjacentEdges(c: Coord): AdjacentEdgeInfo[] {
  const result: AdjacentEdgeInfo[] = [];
  if (c.row > 0) {
    result.push({
      dir: 'N',
      edge: { orientation: 'h', row: c.row - 1, col: c.col },
      neighbor: { row: c.row - 1, col: c.col },
    });
  }
  if (c.row < BOARD_SIZE - 1) {
    result.push({
      dir: 'S',
      edge: { orientation: 'h', row: c.row, col: c.col },
      neighbor: { row: c.row + 1, col: c.col },
    });
  }
  if (c.col < BOARD_SIZE - 1) {
    result.push({
      dir: 'L',
      edge: { orientation: 'v', row: c.row, col: c.col },
      neighbor: { row: c.row, col: c.col + 1 },
    });
  }
  if (c.col > 0) {
    result.push({
      dir: 'O',
      edge: { orientation: 'v', row: c.row, col: c.col - 1 },
      neighbor: { row: c.row, col: c.col - 1 },
    });
  }
  return result;
}

export function getOpenAdjacentWalls(
  c: Coord,
  walls: Record<string, PlayerId>,
): WallEdge[] {
  return getAdjacentEdges(c)
    .filter((info) => walls[wallKey(info.edge)] === undefined)
    .map((info) => info.edge);
}

export function getExistingAdjacentWalls(
  c: Coord,
  walls: Record<string, PlayerId>,
): WallEdge[] {
  return getAdjacentEdges(c)
    .filter((info) => walls[wallKey(info.edge)] !== undefined)
    .map((info) => info.edge);
}

export function formatWallDirection(pieceCoord: Coord, wall: WallEdge): string {
  const adj = getAdjacentEdges(pieceCoord).find(
    (info) => wallKey(info.edge) === wallKey(wall),
  );
  return adj ? adj.dir : '?';
}

export function getPieceAt(pieces: Piece[], coord: Coord): Piece | undefined {
  return pieces.find((p) => p.row === coord.row && p.col === coord.col);
}

/**
 * Calcula todos os destinos legais (0, 1 ou 2 casas) para uma peça.
 * Só inclui destinos onde há ao menos 1 aresta interna livre para construir parede.
 */
export function getReachableDestinations(
  piece: Piece,
  pieces: Piece[],
  walls: Record<string, PlayerId>,
): ReachableDestination[] {
  const occupied = new Set<string>();
  for (const p of pieces) {
    if (p.id !== piece.id) {
      occupied.add(coordKey(p));
    }
  }

  const start: Coord = { row: piece.row, col: piece.col };
  const visited = new Map<string, { coord: Coord; distance: 0 | 1 | 2; path: Coord[] }>();
  visited.set(coordKey(start), { coord: start, distance: 0, path: [start] });

  const queue: { coord: Coord; distance: 0 | 1 | 2; path: Coord[] }[] = [
    { coord: start, distance: 0, path: [start] },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.distance >= 2) continue;

    for (const adj of getAdjacentEdges(current.coord)) {
      if (walls[wallKey(adj.edge)] !== undefined) continue;
      const nKey = coordKey(adj.neighbor);
      if (occupied.has(nKey)) continue;
      if (visited.has(nKey)) continue;

      const nextDist = (current.distance + 1) as 1 | 2;
      const entry = {
        coord: adj.neighbor,
        distance: nextDist,
        path: [...current.path, adj.neighbor],
      };
      visited.set(nKey, entry);
      queue.push(entry);
    }
  }

  const destinations: ReachableDestination[] = [];
  for (const entry of visited.values()) {
    const openWalls = getOpenAdjacentWalls(entry.coord, walls);
    if (openWalls.length > 0) {
      destinations.push({
        coord: entry.coord,
        distance: entry.distance,
        path: entry.path,
        openWalls,
      });
    }
  }
  return destinations;
}

/**
 * Analisa as regiões conectadas (territórios) do tabuleiro via BFS.
 */
export function analyzeTerritories(
  pieces: Piece[],
  walls: Record<string, PlayerId>,
): TerritoryRegion[] {
  const visited = new Set<string>();
  const pieceByCell = new Map<string, Piece>();
  for (const p of pieces) {
    pieceByCell.set(coordKey(p), p);
  }

  const regions: TerritoryRegion[] = [];
  let regionId = 0;

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const start: Coord = { row: r, col: c };
      const sKey = coordKey(start);
      if (visited.has(sKey)) continue;

      const cells: Coord[] = [];
      const pieceIds: string[] = [];
      const playerSet = new Set<PlayerId>();
      const queue: Coord[] = [start];
      visited.add(sKey);

      while (queue.length > 0) {
        const cur = queue.shift()!;
        cells.push(cur);
        const piece = pieceByCell.get(coordKey(cur));
        if (piece) {
          pieceIds.push(piece.id);
          playerSet.add(piece.playerId);
        }

        for (const adj of getAdjacentEdges(cur)) {
          if (walls[wallKey(adj.edge)] !== undefined) continue;
          const nKey = coordKey(adj.neighbor);
          if (visited.has(nKey)) continue;
          visited.add(nKey);
          queue.push(adj.neighbor);
        }
      }

      const playerIds = Array.from(playerSet).sort((a, b) => a - b);
      let status: TerritoryRegion['status'] = 'neutral';
      let owner: PlayerId | null = null;
      if (playerIds.length === 1) {
        status = 'claimed';
        owner = playerIds[0];
      } else if (playerIds.length > 1) {
        status = 'contested';
      }

      regions.push({
        id: regionId++,
        cells,
        pieceIds,
        playerIds,
        owner,
        status,
      });
    }
  }

  return regions;
}

export function computeScores(
  regions: TerritoryRegion[],
  playerIds: PlayerId[],
): PlayerScore[] {
  const map = new Map<PlayerId, number[]>();
  for (const pid of playerIds) {
    map.set(pid, []);
  }

  for (const region of regions) {
    if (region.status === 'claimed' && region.owner !== null) {
      const list = map.get(region.owner);
      if (list) list.push(region.cells.length);
    }
  }

  return playerIds.map((pid) => {
    const sizes = (map.get(pid) ?? []).sort((a, b) => b - a);
    const totalSquares = sizes.reduce((acc, v) => acc + v, 0);
    const largestTerritory = sizes[0] ?? 0;
    return {
      playerId: pid,
      totalSquares,
      largestTerritory,
      regionSizes: sizes,
    };
  });
}

/**
 * Mapa rápido de coordKey -> TerritoryRegion
 */
export function buildCellRegionMap(
  regions: TerritoryRegion[],
): Map<string, TerritoryRegion> {
  const map = new Map<string, TerritoryRegion>();
  for (const region of regions) {
    for (const cell of region.cells) {
      map.set(coordKey(cell), region);
    }
  }
  return map;
}

/**
 * Retorna os jogadores que podem quebrar uma parede adjacente a alguma de suas peças
 * e reconectar sua região com outra região diferente.
 */
export function getBreakableWallsForPlayer(
  playerId: PlayerId,
  pieces: Piece[],
  walls: Record<string, PlayerId>,
): { piece: Piece; edge: WallEdge }[] {
  const playerPieces = pieces.filter((p) => p.playerId === playerId);
  const results: { piece: Piece; edge: WallEdge }[] = [];
  for (const piece of playerPieces) {
    for (const edge of getExistingAdjacentWalls(piece, walls)) {
      results.push({ piece, edge });
    }
  }
  return results;
}
