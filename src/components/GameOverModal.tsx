import React from 'react';
import { GameState, PlayerScore } from '../engine/types';
import { getPlayerTheme } from '../utils/theme';

interface GameOverModalProps {
  state: GameState;
  scores: PlayerScore[];
  onRematch: () => void;
  onNewGame: () => void;
  onInspectBoard: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  scores,
  onRematch,
  onNewGame,
  onInspectBoard,
}) => {
  const sortedScores = [...scores].sort((a, b) => {
    if (b.totalSquares !== a.totalSquares) return b.totalSquares - a.totalSquares;
    return b.largestTerritory - a.largestTerritory;
  });

  const winnerNames = state.winnerIds
    .map((id) => state.config.players.find((p) => p.id === id)?.name ?? '')
    .join(' e ');

  const primaryWinnerTheme = getPlayerTheme(
    state.config.players,
    state.winnerIds[0] ?? 0,
  );

  return (
    <div className="modal-backdrop" onClick={onInspectBoard}>
      <div
        className="modal-card modal-gameover"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
      >
        <div
          className="victory-banner"
          style={{
            borderColor: primaryWinnerTheme.territoryBorder,
            background: `radial-gradient(circle at top, ${primaryWinnerTheme.territoryBg}, transparent 75%)`,
          }}
        >
          <span className="victory-kicker">
            {state.isDraw ? 'EMPATE PERFEITO' : 'FIM DE PARTIDA'}
          </span>
          <h2 id="gameover-title">
            {state.isDraw ? `Empate: ${winnerNames}` : `${winnerNames} venceu!`}
          </h2>
          <p className="victory-reason">
            {state.winReason === 'tiebreaker'
              ? 'Vitória decidida no critério de desempate: maior território único contínuo.'
              : state.winReason === 'draw'
                ? 'Mesma pontuação total e mesmo maior território único.'
                : `Territórios completamente selados em ${state.turnNumber} turnos.`}
          </p>
        </div>

        <div className="score-table">
          {sortedScores.map((sc, rank) => {
            const player = state.config.players.find((p) => p.id === sc.playerId)!;
            const theme = getPlayerTheme(state.config.players, sc.playerId);
            const isWinner = state.winnerIds.includes(sc.playerId);

            return (
              <div
                key={sc.playerId}
                className={`score-row ${isWinner ? 'is-winner' : ''}`}
                style={
                  isWinner
                    ? { borderColor: theme.territoryBorder }
                    : undefined
                }
              >
                <div className="score-row-left">
                  <span className="score-rank">#{rank + 1}</span>
                  <span
                    className="color-pip"
                    style={{
                      backgroundColor: theme.primary,
                      boxShadow: `0 0 10px ${theme.glow}`,
                    }}
                  />
                  <div>
                    <strong>{player.name}</strong>
                    <span className="score-regions">
                      {sc.regionSizes.length > 0
                        ? `Territórios: ${sc.regionSizes.join(' + ')} (maior: ${sc.largestTerritory})`
                        : 'Nenhum território fechado'}
                    </span>
                  </div>
                </div>
                <div className="score-row-pts">
                  <span className="pts-big" style={{ color: theme.bright }}>
                    {sc.totalSquares}
                  </span>
                  <span className="pts-unit">casas</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="modal-actions spread">
          <button
            type="button"
            className="btn-ghost"
            onClick={onInspectBoard}
          >
            Ver Tabuleiro
          </button>
          <div className="modal-actions-right">
            <button
              type="button"
              className="btn-secondary"
              onClick={onNewGame}
            >
              Configurar
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={onRematch}
            >
              Revanche
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
