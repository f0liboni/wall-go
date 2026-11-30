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
  amber: {
    label: 'Âmbar',
    primary: '#f59e0b',
    bright: '#fcd34d',
    deep: '#92400e',
    glow: 'rgba(245, 158, 11, 0.45)',
    territoryBg: 'rgba(245, 158, 11, 0.19)',
    territoryBorder: 'rgba(251, 191, 36, 0.42)',
    wallBg: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
    wallGlow: 'rgba(245, 158, 11, 0.55)',
  },
  cyan: {
    label: 'Ciano',
    primary: '#06b6d4',
    bright: '#67e8f9',
    deep: '#155e75',
    glow: 'rgba(6, 182, 212, 0.45)',
    territoryBg: 'rgba(6, 182, 212, 0.19)',
    territoryBorder: 'rgba(34, 211, 238, 0.42)',
    wallBg: 'linear-gradient(135deg, #22d3ee 0%, #0891b2 100%)',
    wallGlow: 'rgba(6, 182, 212, 0.55)',
  },
  rose: {
    label: 'Carmesim',
    primary: '#f43f5e',
    bright: '#fda4af',
    deep: '#9f1239',
    glow: 'rgba(244, 63, 94, 0.45)',
    territoryBg: 'rgba(244, 63, 94, 0.19)',
    territoryBorder: 'rgba(251, 113, 133, 0.42)',
    wallBg: 'linear-gradient(135deg, #fb7185 0%, #e11d48 100%)',
    wallGlow: 'rgba(244, 63, 94, 0.55)',
  },
  emerald: {
    label: 'Esmeralda',
    primary: '#10b981',
    bright: '#6ee7b7',
    deep: '#065f46',
    glow: 'rgba(16, 185, 129, 0.45)',
    territoryBg: 'rgba(16, 185, 129, 0.19)',
    territoryBorder: 'rgba(52, 211, 153, 0.42)',
    wallBg: 'linear-gradient(135deg, #34d399 0%, #059669 100%)',
    wallGlow: 'rgba(16, 185, 129, 0.55)',
  },
};

export function getPlayerTheme(
  players: PlayerConfig[],
  playerId: PlayerId,
): PlayerTheme {
  const found = players.find((p) => p.id === playerId);
  return PLAYER_THEMES[found?.colorKey ?? 'amber'];
}
