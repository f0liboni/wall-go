import React from 'react';
import { GameState, PlayerScore } from '../engine/types';
import { Translations } from '../utils/i18n';
import { getPlayerTheme } from '../utils/theme';

interface GameOverModalProps {
  state: GameState;
  scores: PlayerScore[];
  t: Translations;
  onRematch: () => void;
  onNewGame: () => void;
  onInspectBoard: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  scores,
  t,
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
    .join(t.andConj);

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
            {state.isDraw ? t.overKickerDraw : t.overKickerEnd}
          </span>
          <h2 id="gameover-title">
            {state.isDraw
              ? t.overTitleDraw(winnerNames)
              : t.overTitleWin(winnerNames)}
          </h2>
          <p className="victory-reason">
            {state.winReason === 'tiebreaker'
              ? t.overReasonTiebreaker
              : state.winReason === 'draw'
                ? t.overReasonDraw
                : t.overReasonTerritory(state.turnNumber)}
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
                      boxShadow: `0 0 8px ${theme.glow}`,
                    }}
                  />
                  <div>
                    <strong>{player.name}</strong>
                    <span className="score-regions">
                      {sc.regionSizes.length > 0
                        ? t.overRegions(sc.regionSizes, sc.largestTerritory)
                        : t.overNoRegion}
                    </span>
                  </div>
                </div>
                <div className="score-row-pts">
                  <span className="pts-big" style={{ color: theme.primary }}>
                    {sc.totalSquares}
                  </span>
                  <span className="pts-unit">{t.overSquares}</span>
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
            {t.overInspectBoard}
          </button>
          <div className="modal-actions-right">
            <button
              type="button"
              className="btn-secondary"
              onClick={onNewGame}
            >
              {t.overConfigure}
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={onRematch}
            >
              {t.overRematch}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
