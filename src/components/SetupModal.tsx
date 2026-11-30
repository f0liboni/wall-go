import React, { useState } from 'react';
import {
  Difficulty,
  GameConfig,
  PlayerConfig,
  SetupVariant,
} from '../engine/types';
import { Translations } from '../utils/i18n';
import { PLAYER_THEMES } from '../utils/theme';

interface SetupModalProps {
  currentConfig: GameConfig;
  t: Translations;
  onStart: (config: GameConfig) => void;
  onClose: () => void;
}

export const SetupModal: React.FC<SetupModalProps> = ({
  currentConfig,
  t,
  onStart,
  onClose,
}) => {
  const [players, setPlayers] = useState<[PlayerConfig, PlayerConfig]>(() => [
    { ...currentConfig.players[0] },
    { ...currentConfig.players[1] },
  ]);
  const [setupVariant, setSetupVariant] = useState<SetupVariant>(
    currentConfig.setupVariant,
  );
  const [turnTimeSeconds, setTurnTimeSeconds] = useState<number | null>(
    currentConfig.turnTimeSeconds,
  );

  const isVsAI = players[1].isAI && !players[0].isAI;

  const updatePlayer = (index: 0 | 1, patch: Partial<PlayerConfig>) => {
    setPlayers((prev) =>
      index === 0
        ? [{ ...prev[0], ...patch }, prev[1]]
        : [prev[0], { ...prev[1], ...patch }],
    );
  };

  const selectMode = (mode: 'vs-ai' | 'local') => {
    if (mode === 'vs-ai') {
      setPlayers((prev) => [
        { ...prev[0], name: t.defaultYou, isAI: false },
        {
          ...prev[1],
          name: t.defaultAI,
          isAI: true,
          aiDifficulty: prev[1].aiDifficulty || 'medium',
        },
      ]);
    } else {
      setPlayers((prev) => [
        { ...prev[0], name: t.defaultPlayer1, isAI: false },
        { ...prev[1], name: t.defaultPlayer2, isAI: false },
      ]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart({
      players: [
        { ...players[0], name: players[0].name.trim() || t.defaultPlayer1 },
        { ...players[1], name: players[1].name.trim() || t.defaultPlayer2 },
      ],
      setupVariant,
      wallBreakEnabled: false,
      turnTimeSeconds,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-setup"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="setup-modal-title"
      >
        <div className="modal-header">
          <div>
            <h2 id="setup-modal-title">{t.setupTitle}</h2>
            <p className="modal-subtitle">{t.setupSubtitle}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={t.close}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="setup-form">
          <div className="setup-section">
            <span className="section-label">{t.gameMode}</span>
            <div className="segmented-control">
              <button
                type="button"
                className={isVsAI ? 'active' : ''}
                onClick={() => selectMode('vs-ai')}
              >
                {t.modeVsAI}
              </button>
              <button
                type="button"
                className={!isVsAI ? 'active' : ''}
                onClick={() => selectMode('local')}
              >
                {t.modeLocal}
              </button>
            </div>
          </div>

          <div className="setup-section">
            <span className="section-label">{t.playersSection}</span>
            <div className="player-config-list">
              {players.map((p, idx) => {
                const i = idx as 0 | 1;
                const theme = PLAYER_THEMES[p.colorKey];
                return (
                  <div key={p.id} className="player-config-row">
                    <span
                      className="color-pip"
                      style={{
                        backgroundColor: theme.primary,
                        boxShadow: `0 0 8px ${theme.glow}`,
                      }}
                    />
                    <input
                      type="text"
                      value={p.name}
                      maxLength={18}
                      onChange={(e) => updatePlayer(i, { name: e.target.value })}
                      className="player-name-input"
                      aria-label={t.playerNameAria(idx + 1)}
                    />
                    <button
                      type="button"
                      className={`toggle-pill ${p.isAI ? 'is-ai' : ''}`}
                      onClick={() =>
                        updatePlayer(i, {
                          isAI: !p.isAI,
                          name: !p.isAI
                            ? idx === 1
                              ? t.defaultAI
                              : t.defaultAI1
                            : idx === 0
                              ? t.defaultPlayer1
                              : t.defaultPlayer2,
                        })
                      }
                    >
                      {p.isAI ? t.ai : t.human}
                    </button>
                    {p.isAI && (
                      <select
                        value={p.aiDifficulty}
                        onChange={(e) =>
                          updatePlayer(i, {
                            aiDifficulty: e.target.value as Difficulty,
                          })
                        }
                        className="difficulty-select"
                        aria-label={t.aiDifficultyAria(idx + 1)}
                      >
                        {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                          <option key={d} value={d}>
                            {t.difficulty[d]}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="setup-options-grid">
            <div className="setup-section">
              <span className="section-label">{t.initialSetup}</span>
              <div className="segmented-control compact">
                <button
                  type="button"
                  className={setupVariant === 'devils-plan' ? 'active' : ''}
                  onClick={() => setSetupVariant('devils-plan')}
                >
                  {t.setupDevilsPlan}
                </button>
                <button
                  type="button"
                  className={setupVariant === 'free-draft' ? 'active' : ''}
                  onClick={() => setSetupVariant('free-draft')}
                >
                  {t.setupFreeDraft}
                </button>
              </div>
            </div>

            <div className="setup-section">
              <span className="section-label">{t.turnTimer}</span>
              <div className="segmented-control compact">
                {[
                  { label: t.timerOff, value: null },
                  { label: '60s', value: 60 },
                  { label: '90s', value: 90 },
                ].map((opt) => (
                  <button
                    key={String(opt.value)}
                    type="button"
                    className={turnTimeSeconds === opt.value ? 'active' : ''}
                    onClick={() => setTurnTimeSeconds(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              {t.cancel}
            </button>
            <button type="submit" className="btn-primary">
              {t.startMatch}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
