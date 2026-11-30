import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Board, TurnSubPhase } from './components/Board';
import { GameOverModal } from './components/GameOverModal';
import { RulesModal } from './components/RulesModal';
import { SetupModal } from './components/SetupModal';
import { chooseAIInitialPlacement, chooseAITurn } from './engine/ai';
import {
  analyzeTerritories,
  computeScores,
  coordKey,
  getBreakableWallsForPlayer,
  getOpenAdjacentWalls,
  getPieceAt,
  getReachableDestinations,
  sameCoord,
  wallKey,
} from './engine/board';
import {
  createDefaultConfig,
  createInitialGameState,
  declineFinalWallBreak,
  executeTurn,
  getActivePlayer,
  placeInitialPiece,
} from './engine/game';
import { Coord, GameConfig, GameState, Piece, WallEdge } from './engine/types';
import { sound } from './utils/sound';
import { getPlayerTheme } from './utils/theme';

export const App: React.FC = () => {
  const [state, setState] = useState<GameState>(() =>
    createInitialGameState(createDefaultConfig(2, true)),
  );
  const [undoStack, setUndoStack] = useState<GameState[]>([]);

  // Sub-estado do turno humano atual
  const [subPhase, setSubPhase] = useState<TurnSubPhase>('idle');
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [pendingMoveCoord, setPendingMoveCoord] = useState<Coord | null>(null);
  const [pendingBrokenWall, setPendingBrokenWall] = useState<WallEdge | null>(
    null,
  );

  // Modais & Preferências
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showGameOverModal, setShowGameOverModal] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [aiThinking, setAiThinking] = useState(false);

  // Temporizador opcional
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const historyEndRef = useRef<HTMLDivElement | null>(null);

  const activePlayer = useMemo(() => getActivePlayer(state), [state]);
  const activeTheme = useMemo(
    () => getPlayerTheme(state.config.players, activePlayer.id),
    [state.config.players, activePlayer.id],
  );
  const isHumanTurn = state.phase !== 'gameover' && !activePlayer.isAI;

  const regions = useMemo(
    () => analyzeTerritories(state.pieces, state.walls),
    [state.pieces, state.walls],
  );

  const scores = useMemo(
    () =>
      computeScores(
        regions,
        state.config.players.map((p) => p.id),
      ),
    [regions, state.config.players],
  );

  const boardStats = useMemo(() => {
    let claimed = 0;
    let contested = 0;
    let neutral = 0;
    for (const r of regions) {
      if (r.status === 'claimed') claimed += r.cells.length;
      else if (r.status === 'contested') contested += r.cells.length;
      else neutral += r.cells.length;
    }
    return {
      claimed,
      contested,
      neutral,
      wallsBuilt: Object.keys(state.walls).length,
    };
  }, [regions, state.walls]);

  // Paredes efetivas considerando eventual parede quebrada pendente
  const effectiveWalls = useMemo(() => {
    if (!pendingBrokenWall) return state.walls;
    const copy = { ...state.walls };
    delete copy[wallKey(pendingBrokenWall)];
    return copy;
  }, [state.walls, pendingBrokenWall]);

  const selectablePieceIds = useMemo(() => {
    const ids = new Set<string>();
    if (state.phase !== 'playing' || !isHumanTurn) return ids;
    if (state.awaitingFinalBreakDecision && !pendingBrokenWall) return ids;

    const myPieces = state.pieces.filter((p) => p.playerId === activePlayer.id);
    for (const piece of myPieces) {
      if (
        getReachableDestinations(piece, state.pieces, effectiveWalls).length > 0
      ) {
        ids.add(piece.id);
      }
    }
    return ids;
  }, [
    state.phase,
    state.pieces,
    state.awaitingFinalBreakDecision,
    isHumanTurn,
    activePlayer.id,
    effectiveWalls,
    pendingBrokenWall,
  ]);

  const selectedPiece = useMemo(
    () => state.pieces.find((p) => p.id === selectedPieceId) ?? null,
    [state.pieces, selectedPieceId],
  );

  const reachableDestinations = useMemo(() => {
    if (subPhase !== 'selecting-destination' || !selectedPiece) return [];
    return getReachableDestinations(selectedPiece, state.pieces, effectiveWalls);
  }, [subPhase, selectedPiece, state.pieces, effectiveWalls]);

  const validWallOptions = useMemo(() => {
    if (subPhase !== 'selecting-wall' || !pendingMoveCoord) return [];
    return getOpenAdjacentWalls(pendingMoveCoord, effectiveWalls);
  }, [subPhase, pendingMoveCoord, effectiveWalls]);

  const breakableWalls = useMemo(() => {
    if (
      state.phase !== 'playing' ||
      !isHumanTurn ||
      state.wallBreaksLeft[activePlayer.id] <= 0
    ) {
      return [];
    }
    return getBreakableWallsForPlayer(activePlayer.id, state.pieces, state.walls);
  }, [state.phase, state.pieces, state.walls, state.wallBreaksLeft, isHumanTurn, activePlayer.id]);

  const resetTurnSelection = useCallback(() => {
    setSubPhase('idle');
    setSelectedPieceId(null);
    setPendingMoveCoord(null);
    setPendingBrokenWall(null);
  }, []);

  const commitState = useCallback(
    (next: GameState, prev: GameState, playSoundKind: 'place' | 'wall' | 'decline') => {
      setUndoStack((stack) => [...stack.slice(-39), prev]);
      setState(next);
      resetTurnSelection();

      // Verifica se houve novo território conquistado
      const prevClaimed = analyzeTerritories(prev.pieces, prev.walls)
        .filter((r) => r.status === 'claimed')
        .reduce((acc, r) => acc + r.cells.length, 0);
      const nextClaimed = analyzeTerritories(next.pieces, next.walls)
        .filter((r) => r.status === 'claimed')
        .reduce((acc, r) => acc + r.cells.length, 0);

      if (next.phase === 'gameover') {
        sound.playVictory();
        setShowGameOverModal(true);
      } else if (nextClaimed > prevClaimed && playSoundKind === 'wall') {
        sound.playWallPlace();
        setTimeout(() => sound.playTerritoryCapture(), 120);
      } else if (playSoundKind === 'place') {
        sound.playPieceMove();
      } else if (playSoundKind === 'wall') {
        sound.playWallPlace();
      }
    },
    [resetTurnSelection],
  );

  const handleStartNewGame = useCallback(
    (config: GameConfig) => {
      setState(createInitialGameState(config));
      setUndoStack([]);
      resetTurnSelection();
      setShowSetupModal(false);
      setShowGameOverModal(false);
      setAiThinking(false);
    },
    [resetTurnSelection],
  );

  const handleRematch = useCallback(() => {
    handleStartNewGame(state.config);
  }, [handleStartNewGame, state.config]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;

    // Se houver IA na partida, volta até o turno anterior de um jogador humano
    const hasAnyAI = state.config.players.some((p) => p.isAI);
    let targetIdx = undoStack.length - 1;
    if (hasAnyAI) {
      while (targetIdx > 0) {
        const snap = undoStack[targetIdx];
        const snapPlayer = getActivePlayer(snap);
        if (!snapPlayer.isAI) break;
        targetIdx--;
      }
    }

    const restored = undoStack[targetIdx];
    setState(restored);
    setUndoStack((stack) => stack.slice(0, targetIdx));
    resetTurnSelection();
    setShowGameOverModal(false);
    setAiThinking(false);
  }, [undoStack, state.config.players, resetTurnSelection]);

  // Clique em uma casa do tabuleiro
  const handleCellClick = useCallback(
    (coord: Coord) => {
      if (!isHumanTurn) return;

      // Fase de posicionamento inicial
      if (state.phase === 'setup') {
        if (getPieceAt(state.pieces, coord)) return;
        const next = placeInitialPiece(state, coord);
        commitState(next, state, 'place');
        return;
      }

      if (state.phase !== 'playing') return;

      // Se estava aguardando decisão de Quebra-Parede final e não quebrou nenhuma parede ainda
      if (state.awaitingFinalBreakDecision && !pendingBrokenWall) {
        return;
      }

      // Passo 1: escolher peça ou destino
      if (subPhase === 'idle' || subPhase === 'selecting-destination') {
        const clickedPiece = getPieceAt(state.pieces, coord);

        // Se já havia peça selecionada e clicou em um destino alcançável (incluindo a própria peça = 0 casas)
        if (subPhase === 'selecting-destination' && selectedPiece) {
          const isReachable = reachableDestinations.some((d) =>
            sameCoord(d.coord, coord),
          );

          // Clicou em outra peça própria (e não tinha quebrado parede para a atual): troca seleção
          if (
            clickedPiece &&
            clickedPiece.id !== selectedPiece.id &&
            selectablePieceIds.has(clickedPiece.id) &&
            !pendingBrokenWall
          ) {
            setSelectedPieceId(clickedPiece.id);
            sound.playPieceMove();
            return;
          }

          if (isReachable) {
            setPendingMoveCoord(coord);
            setSubPhase('selecting-wall');
            sound.playPieceMove();
            return;
          }

          // Clicou fora: desseleciona (a menos que já tenha quebrado parede neste turno)
          if (!pendingBrokenWall) {
            setSelectedPieceId(null);
            setSubPhase('idle');
          }
          return;
        }

        // Seleciona uma peça própria válida
        if (clickedPiece && selectablePieceIds.has(clickedPiece.id)) {
          setSelectedPieceId(clickedPiece.id);
          setSubPhase('selecting-destination');
          sound.playPieceMove();
        }
      }
    },
    [
      isHumanTurn,
      state,
      pendingBrokenWall,
      subPhase,
      selectedPiece,
      reachableDestinations,
      selectablePieceIds,
      commitState,
    ],
  );

  // Clique em uma aresta de parede (Passo 2)
  const handleWallClick = useCallback(
    (wall: WallEdge) => {
      if (
        !isHumanTurn ||
        subPhase !== 'selecting-wall' ||
        !selectedPieceId ||
        !pendingMoveCoord
      ) {
        return;
      }
      const next = executeTurn(state, {
        pieceId: selectedPieceId,
        to: pendingMoveCoord,
        wall,
        brokenWall: pendingBrokenWall ?? undefined,
      });
      commitState(next, state, 'wall');
    },
    [
      isHumanTurn,
      subPhase,
      selectedPieceId,
      pendingMoveCoord,
      pendingBrokenWall,
      state,
      commitState,
    ],
  );

  // Clique em uma parede existente para quebrar (Quebra-Parede)
  const handleBreakWallClick = useCallback(
    (piece: Piece, wall: WallEdge) => {
      if (!isHumanTurn || subPhase !== 'selecting-break-wall') return;
      sound.playWallBreak();
      setPendingBrokenWall(wall);
      setSelectedPieceId(piece.id);
      setPendingMoveCoord(null);
      setSubPhase('selecting-destination');
    },
    [isHumanTurn, subPhase],
  );

  const handleToggleBreakMode = useCallback(() => {
    if (subPhase === 'selecting-break-wall') {
      setSubPhase('idle');
    } else {
      setSelectedPieceId(null);
      setPendingMoveCoord(null);
      setPendingBrokenWall(null);
      setSubPhase('selecting-break-wall');
    }
  }, [subPhase]);

  const handleCancelMove = useCallback(() => {
    if (subPhase === 'selecting-wall') {
      setPendingMoveCoord(null);
      setSubPhase('selecting-destination');
    } else if (pendingBrokenWall) {
      setPendingBrokenWall(null);
      setSelectedPieceId(null);
      setSubPhase('idle');
    } else {
      resetTurnSelection();
    }
  }, [subPhase, pendingBrokenWall, resetTurnSelection]);

  const handleDeclineFinalBreak = useCallback(() => {
    const next = declineFinalWallBreak(state);
    commitState(next, state, 'decline');
  }, [state, commitState]);

  // Turno automático da IA
  useEffect(() => {
    if (state.phase === 'gameover') return;
    if (!activePlayer.isAI) {
      setAiThinking(false);
      return;
    }

    setAiThinking(true);
    const delay = state.phase === 'setup' ? 380 : 480;
    const timer = window.setTimeout(() => {
      if (state.phase === 'setup') {
        const coord = chooseAIInitialPlacement(state, activePlayer.aiDifficulty);
        const next = placeInitialPiece(state, coord);
        commitState(next, state, 'place');
      } else {
        const action = chooseAITurn(state, activePlayer.aiDifficulty);
        if (action === null) {
          const next = declineFinalWallBreak(state);
          commitState(next, state, 'decline');
        } else {
          if (action.brokenWall) sound.playWallBreak();
          const next = executeTurn(state, action);
          commitState(next, state, 'wall');
        }
      }
      setAiThinking(false);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [state, activePlayer, commitState]);

  // Temporizador opcional por turno
  useEffect(() => {
    const limit = state.config.turnTimeSeconds;
    if (!limit || state.phase === 'gameover' || activePlayer.isAI) {
      setSecondsLeft(null);
      return;
    }

    setSecondsLeft(limit);
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [
    state.config.turnTimeSeconds,
    state.phase,
    state.turnNumber,
    state.setupIndex,
    activePlayer.isAI,
  ]);

  // Quando o tempo do turno esgota, executa uma jogada automática válida
  useEffect(() => {
    if (secondsLeft !== 0 || !isHumanTurn || state.phase === 'gameover') return;
    if (state.phase === 'setup') {
      const coord = chooseAIInitialPlacement(state, 'easy');
      commitState(placeInitialPiece(state, coord), state, 'place');
    } else {
      const action = chooseAITurn(state, 'easy');
      if (action === null) {
        commitState(declineFinalWallBreak(state), state, 'decline');
      } else {
        commitState(executeTurn(state, action), state, 'wall');
      }
    }
  }, [secondsLeft, isHumanTurn, state, commitState]);

  // Atalhos de teclado (Esc para voltar/cancelar, R para regras)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (showSetupModal) setShowSetupModal(false);
        else if (showRulesModal) setShowRulesModal(false);
        else if (showGameOverModal) setShowGameOverModal(false);
        else handleCancelMove();
      } else if (e.key.toLowerCase() === 'r' && !showSetupModal) {
        setShowRulesModal((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSetupModal, showRulesModal, showGameOverModal, handleCancelMove]);

  // Auto-scroll do histórico
  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [state.history.length]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      sound.enabled = !prev;
      return !prev;
    });
  };

  // Mensagem clara do passo atual acima do tabuleiro
  const statusBanner = useMemo(() => {
    if (state.phase === 'gameover') {
      const names = state.winnerIds
        .map((id) => state.config.players.find((p) => p.id === id)?.name)
        .join(' e ');
      return {
        stepTag: 'ENCERRADO',
        text: state.isDraw ? `Empate entre ${names}` : `Vitória de ${names}!`,
      };
    }

    if (aiThinking || activePlayer.isAI) {
      return {
        stepTag: state.phase === 'setup' ? 'POSICIONAMENTO' : `TURNO ${state.turnNumber}`,
        text: `${activePlayer.name} está calculando a jogada…`,
      };
    }

    if (state.phase === 'setup') {
      const remaining = state.setupQueue.length - state.setupIndex;
      return {
        stepTag: `POSICIONAMENTO (${state.setupIndex + 1}/${state.setupQueue.length})`,
        text: `${activePlayer.name}: escolha uma casa livre para sua peça (${remaining} restante${remaining > 1 ? 's' : ''})`,
      };
    }

    if (state.awaitingFinalBreakDecision && !pendingBrokenWall) {
      return {
        stepTag: 'TERRITÓRIOS SELADOS',
        text: `${activePlayer.name}: deseja usar seu Quebra-Parede ou encerrar a partida?`,
      };
    }

    if (subPhase === 'selecting-break-wall') {
      return {
        stepTag: 'QUEBRA-PAREDE',
        text: 'Clique em uma parede destacada adjacente a uma de suas peças para destruí-la',
      };
    }

    if (subPhase === 'selecting-wall') {
      return {
        stepTag: 'PASSO 2 DE 2',
        text: 'Construa uma parede em uma das arestas iluminadas ao redor da peça',
      };
    }

    if (subPhase === 'selecting-destination') {
      return {
        stepTag: 'PASSO 1 DE 2',
        text: 'Mova 1 ou 2 casas — ou clique na própria peça para ficar parado e murar',
      };
    }

    return {
      stepTag: `TURNO ${state.turnNumber}`,
      text: `${activePlayer.name}: selecione uma de suas peças para mover`,
    };
  }, [state, activePlayer, aiThinking, subPhase, pendingBrokenWall]);

  const canOfferWallBreak =
    state.phase === 'playing' &&
    isHumanTurn &&
    state.wallBreaksLeft[activePlayer.id] > 0 &&
    breakableWalls.length > 0 &&
    !pendingBrokenWall;

  return (
    <div className="app-shell">
      {/* Cabeçalho minimalista */}
      <header className="top-bar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
          <div>
            <h1>WALL GO</h1>
            <span className="brand-sub">Estratégia de Território 7×7</span>
          </div>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="btn-header btn-accent"
            onClick={() => setShowSetupModal(true)}
          >
            Nova Partida
          </button>
          <button
            type="button"
            className="btn-header"
            onClick={() => setShowRulesModal(true)}
          >
            Regras
          </button>
          <button
            type="button"
            className="btn-header icon-only"
            onClick={toggleSound}
            title={soundEnabled ? 'Silenciar sons' : 'Ativar sons'}
            aria-label={soundEnabled ? 'Silenciar sons' : 'Ativar sons'}
          >
            {soundEnabled ? '🔊' : '🔇'}
          </button>
        </div>
      </header>

      {/* Palco principal */}
      <main className="game-layout">
        {/* Coluna Esquerda: Jogadores e Placar */}
        <aside className="panel panel-players" aria-label="Jogadores e pontuação">
          <div className="panel-title-row">
            <h2>Jogadores</h2>
            <span className="mode-pill">
              {state.config.players.some((p) => p.isAI) ? '1 vs IA' : '2P Local'}
            </span>
          </div>

          <div className="player-cards">
            {state.config.players.map((player) => {
              const theme = getPlayerTheme(state.config.players, player.id);
              const score = scores.find((s) => s.playerId === player.id);
              const isActive =
                state.phase !== 'gameover' && activePlayer.id === player.id;
              const isWinner =
                state.phase === 'gameover' &&
                state.winnerIds.includes(player.id);
              const pieceCount = state.pieces.filter(
                (p) => p.playerId === player.id,
              ).length;
              const breaksLeft = state.wallBreaksLeft[player.id];

              return (
                <div
                  key={player.id}
                  className={[
                    'player-card',
                    isActive ? 'is-active' : '',
                    isWinner ? 'is-winner' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{
                    ['--p-color' as string]: theme.primary,
                    ['--p-bright' as string]: theme.bright,
                    ['--p-glow' as string]: theme.glow,
                    ['--p-bg' as string]: theme.territoryBg,
                  }}
                >
                  <div className="player-card-top">
                    <div className="player-identity">
                      <span className="player-token" />
                      <div>
                        <div className="player-name-line">
                          <strong>{player.name}</strong>
                          {player.isAI && (
                            <span className="tag-ai">
                              IA{' '}
                              {player.aiDifficulty === 'easy'
                                ? 'Fácil'
                                : player.aiDifficulty === 'hard'
                                  ? 'Difícil'
                                  : 'Médio'}
                            </span>
                          )}
                        </div>
                        <span className="player-meta">
                          {pieceCount} peça{pieceCount !== 1 ? 's' : ''}
                          {state.config.wallBreakEnabled && (
                            <>
                              {' • '}
                              {breaksLeft > 0
                                ? '⚡ Quebra disponível'
                                : 'Quebra usado'}
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="player-score-box">
                      <span className="score-value">
                        {score?.totalSquares ?? 0}
                      </span>
                      <span className="score-label">casas</span>
                    </div>
                  </div>

                  {score && score.largestTerritory > 0 && (
                    <div className="player-territory-detail">
                      <span>Maior território: {score.largestTerritory}</span>
                      <span>
                        {score.regionSizes.length > 1
                          ? `(${score.regionSizes.join(' + ')})`
                          : ''}
                      </span>
                    </div>
                  )}

                  {isActive && secondsLeft !== null && (
                    <div className="timer-bar-wrap">
                      <div
                        className={`timer-bar-fill ${secondsLeft <= 10 ? 'is-low' : ''}`}
                        style={{
                          width: `${(secondsLeft / (state.config.turnTimeSeconds ?? 60)) * 100}%`,
                        }}
                      />
                      <span className="timer-text">{secondsLeft}s</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Legenda compacta */}
          <div className="mini-legend">
            <div className="legend-row">
              <span className="legend-swatch swatch-claimed" />
              <span>Território garantido (pontua)</span>
            </div>
            <div className="legend-row">
              <span className="legend-swatch swatch-contested" />
              <span>Zona em disputa</span>
            </div>
            <div className="legend-row">
              <span className="legend-swatch swatch-neutral" />
              <span>Zona neutra vazia (0 pts)</span>
            </div>
          </div>
        </aside>

        {/* Centro: Barra de status + Tabuleiro */}
        <section className="board-stage">
          <div
            className="turn-banner"
            style={{
              ['--active-color' as string]: activeTheme.primary,
              ['--active-glow' as string]: activeTheme.glow,
            }}
          >
            <div className="turn-banner-info">
              <span className="step-badge">{statusBanner.stepTag}</span>
              <p className="step-text">{statusBanner.text}</p>
            </div>

            <div className="turn-banner-actions">
              {(subPhase === 'selecting-wall' ||
                subPhase === 'selecting-break-wall' ||
                pendingBrokenWall) && (
                <button
                  type="button"
                  className="btn-inline"
                  onClick={handleCancelMove}
                >
                  ← Voltar
                </button>
              )}

              {canOfferWallBreak && subPhase !== 'selecting-wall' && (
                <button
                  type="button"
                  className={`btn-inline btn-break ${subPhase === 'selecting-break-wall' ? 'is-armed' : ''}`}
                  onClick={handleToggleBreakMode}
                >
                  {subPhase === 'selecting-break-wall'
                    ? 'Cancelar Quebra'
                    : '⚡ Quebra-Parede (1×)'}
                </button>
              )}

              {state.awaitingFinalBreakDecision &&
                isHumanTurn &&
                !pendingBrokenWall && (
                  <button
                    type="button"
                    className="btn-inline btn-finish"
                    onClick={handleDeclineFinalBreak}
                  >
                    Encerrar e Contar Pontos
                  </button>
                )}

              {state.phase === 'gameover' && (
                <button
                  type="button"
                  className="btn-inline btn-finish"
                  onClick={() => setShowGameOverModal(true)}
                >
                  Ver Resultado
                </button>
              )}
            </div>
          </div>

          <Board
            state={state}
            regions={regions}
            subPhase={subPhase}
            isHumanTurn={isHumanTurn}
            selectedPieceId={selectedPieceId}
            pendingMoveCoord={pendingMoveCoord}
            pendingBrokenWall={pendingBrokenWall}
            reachableDestinations={reachableDestinations}
            validWallOptions={validWallOptions}
            breakableWalls={breakableWalls}
            selectablePieceIds={selectablePieceIds}
            onCellClick={handleCellClick}
            onWallClick={handleWallClick}
            onBreakWallClick={handleBreakWallClick}
          />
        </section>

        {/* Coluna Direita: Controles, Estatísticas & Histórico */}
        <aside className="panel panel-sidebar" aria-label="Controles e histórico">
          <div className="sidebar-controls">
            <button
              type="button"
              className="btn-control"
              disabled={undoStack.length === 0 || aiThinking}
              onClick={handleUndo}
            >
              ↶ Desfazer
            </button>
            <button
              type="button"
              className="btn-control"
              onClick={handleRematch}
            >
              ↻ Reiniciar
            </button>
          </div>

          <div className="stats-grid">
            <div className="stat-box">
              <span className="stat-num">{boardStats.claimed}</span>
              <span className="stat-lbl">Garantidas</span>
            </div>
            <div className="stat-box">
              <span className="stat-num">{boardStats.contested}</span>
              <span className="stat-lbl">Em disputa</span>
            </div>
            <div className="stat-box">
              <span className="stat-num">{boardStats.wallsBuilt}</span>
              <span className="stat-lbl">Paredes</span>
            </div>
          </div>

          <div className="history-section">
            <div className="panel-title-row">
              <h2>Histórico</h2>
              <span className="history-count">{state.history.length}</span>
            </div>
            <div className="history-list">
              {state.history.length === 0 ? (
                <p className="history-empty">
                  Nenhuma jogada ainda. Posicione suas peças para começar!
                </p>
              ) : (
                state.history.map((item, idx) => {
                  const p = state.config.players.find(
                    (pl) => pl.id === item.playerId,
                  );
                  const t = getPlayerTheme(state.config.players, item.playerId);
                  return (
                    <div
                      key={`${item.kind}-${idx}-${coordKey(item.to)}`}
                      className="history-item"
                    >
                      <span className="history-idx">{idx + 1}.</span>
                      <span
                        className="history-dot"
                        style={{ backgroundColor: t.primary }}
                        title={p?.name}
                      />
                      <span className="history-notation">{item.notation}</span>
                    </div>
                  );
                })
              )}
              <div ref={historyEndRef} />
            </div>
          </div>
        </aside>
      </main>

      {showSetupModal && (
        <SetupModal
          currentConfig={state.config}
          onStart={handleStartNewGame}
          onClose={() => setShowSetupModal(false)}
        />
      )}

      {showRulesModal && <RulesModal onClose={() => setShowRulesModal(false)} />}

      {showGameOverModal && state.phase === 'gameover' && (
        <GameOverModal
          state={state}
          scores={scores}
          onRematch={handleRematch}
          onNewGame={() => {
            setShowGameOverModal(false);
            setShowSetupModal(true);
          }}
          onInspectBoard={() => setShowGameOverModal(false)}
        />
      )}
    </div>
  );
};

export default App;
