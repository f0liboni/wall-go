import React, { useState } from 'react';
import {
  Difficulty,
  GameConfig,
  PlayerConfig,
  SetupVariant,
} from '../engine/types';
import { PLAYER_THEMES } from '../utils/theme';

interface SetupModalProps {
  currentConfig: GameConfig;
  onStart: (config: GameConfig) => void;
  onClose: () => void;
}

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Fácil',
  medium: 'Médio',
  hard: 'Difícil',
};

export const SetupModal: React.FC<SetupModalProps> = ({
  currentConfig,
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
        { ...prev[0], name: 'Você', isAI: false },
        {
          ...prev[1],
          name: 'IA Estrategista',
          isAI: true,
          aiDifficulty: prev[1].aiDifficulty || 'medium',
        },
      ]);
    } else {
      setPlayers((prev) => [
        { ...prev[0], name: 'Jogador 1', isAI: false },
        { ...prev[1], name: 'Jogador 2', isAI: false },
      ]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart({
      players: [
        { ...players[0], name: players[0].name.trim() || 'Jogador 1' },
        { ...players[1], name: players[1].name.trim() || 'Jogador 2' },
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
            <h2 id="setup-modal-title">Nova Partida (2 Jogadores)</h2>
            <p className="modal-subtitle">
              Escolha entre jogar contra a IA ou duelo local no mesmo dispositivo
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="setup-form">
          {/* Modo de jogo */}
          <div className="setup-section">
            <span className="section-label">Modo de Jogo</span>
            <div className="segmented-control">
              <button
                type="button"
                className={isVsAI ? 'active' : ''}
                onClick={() => selectMode('vs-ai')}
              >
                1 vs IA
              </button>
              <button
                type="button"
                className={!isVsAI ? 'active' : ''}
                onClick={() => selectMode('local')}
              >
                2 Jogadores (Local)
              </button>
            </div>
          </div>

          {/* Participantes */}
          <div className="setup-section">
            <span className="section-label">Jogadores (4 peças cada)</span>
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
                        boxShadow: `0 0 10px ${theme.glow}`,
                      }}
                    />
                    <input
                      type="text"
                      value={p.name}
                      maxLength={18}
                      onChange={(e) => updatePlayer(i, { name: e.target.value })}
                      className="player-name-input"
                      aria-label={`Nome do jogador ${idx + 1}`}
                    />
                    <button
                      type="button"
                      className={`toggle-pill ${p.isAI ? 'is-ai' : ''}`}
                      onClick={() =>
                        updatePlayer(i, {
                          isAI: !p.isAI,
                          name: !p.isAI
                            ? idx === 1
                              ? 'IA Estrategista'
                              : 'IA Âmbar'
                            : `Jogador ${idx + 1}`,
                        })
                      }
                    >
                      {p.isAI ? 'IA' : 'Humano'}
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
                        aria-label={`Dificuldade da IA ${idx + 1}`}
                      >
                        {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                          <option key={d} value={d}>
                            {DIFFICULTY_LABELS[d]}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Regras da partida */}
          <div className="setup-options-grid">
            <div className="setup-section">
              <span className="section-label">Posicionamento Inicial</span>
              <div className="segmented-control compact">
                <button
                  type="button"
                  className={setupVariant === 'devils-plan' ? 'active' : ''}
                  onClick={() => setSetupVariant('devils-plan')}
                >
                  Devil&apos;s Plan (2 + 2)
                </button>
                <button
                  type="button"
                  className={setupVariant === 'free-draft' ? 'active' : ''}
                  onClick={() => setSetupVariant('free-draft')}
                >
                  Livre (4 cada)
                </button>
              </div>
            </div>

            <div className="setup-section">
              <span className="section-label">Tempo por Turno</span>
              <div className="segmented-control compact">
                {[
                  { label: 'Livre', value: null },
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
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Iniciar Partida
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
