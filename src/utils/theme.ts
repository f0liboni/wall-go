import { PlayerConfig, PlayerId } from '../engine/types';

export interface PlayerTheme {
  label: string;
  primary: string;
  bright: string;
  deep: string;
  glow: string;
  territoryBg: string;
  territoryBorder: string;
  wallBg: string;
  wallGlow: string;
}

export const PLAYER_THEMES: Record<PlayerConfig['colorKey'], PlayerTheme> = {
  // Terracota / Vermelho-telha clássico sobre madeira clara
  amber: {
    label: 'Terracota',
    primary: '#c84b36',
    bright: '#e26d58',
    deep: '#882b1d',
    glow: 'rgba(200, 75, 54, 0.32)',
    territoryBg: 'rgba(200, 75, 54, 0.24)',
    territoryBorder: 'rgba(182, 58, 38, 0.55)',
    wallBg: 'linear-gradient(180deg, #d85c47 0%, #a93624 100%)',
    wallGlow: 'rgba(200, 75, 54, 0.42)',
  },
  // Azul-marinho / Índigo clássico sobre madeira clara
  cyan: {
    label: 'Índigo',
    primary: '#2c5f8a',
    bright: '#4c86b5',
    deep: '#193b59',
    glow: 'rgba(44, 95, 138, 0.32)',
    territoryBg: 'rgba(44, 95, 138, 0.24)',
    territoryBorder: 'rgba(35, 80, 118, 0.55)',
    wallBg: 'linear-gradient(180deg, #3b74a4 0%, #20496c 100%)',
    wallGlow: 'rgba(44, 95, 138, 0.42)',
  },
  rose: {
    label: 'Vinho',
    primary: '#a33b5c',
    bright: '#c95c7d',
    deep: '#6b2038',
    glow: 'rgba(163, 59, 92, 0.3)',
    territoryBg: 'rgba(163, 59, 92, 0.22)',
    territoryBorder: 'rgba(163, 59, 92, 0.5)',
    wallBg: 'linear-gradient(180deg, #b84a6d 0%, #832a46 100%)',
    wallGlow: 'rgba(163, 59, 92, 0.4)',
  },
  emerald: {
    label: 'Musgo',
    primary: '#357a55',
    bright: '#539e74',
    deep: '#1f4f36',
    glow: 'rgba(53, 122, 85, 0.3)',
    territoryBg: 'rgba(53, 122, 85, 0.22)',
    territoryBorder: 'rgba(53, 122, 85, 0.5)',
    wallBg: 'linear-gradient(180deg, #438f66 0%, #266041 100%)',
    wallGlow: 'rgba(53, 122, 85, 0.4)',
  },
};

export function getPlayerTheme(
  players: PlayerConfig[],
  playerId: PlayerId,
): PlayerTheme {
  const found = players.find((p) => p.id === playerId);
  return PLAYER_THEMES[found?.colorKey ?? 'amber'];
}
