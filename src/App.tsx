import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Board, TurnSubPhase } from './components/Board';
import { GameOverModal } from './components/GameOverModal';
import { RulesModal } from './components/RulesModal';
import { SetupModal } from './components/SetupModal';
import { chooseAIInitialPlacement, chooseAITurn } from './engine/ai';
import {
  analyzeTerritories,
  computeScores,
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
import {
  Locale,
  TRANSLATIONS,
  detectInitialLocale,
  formatMoveNotation,
  localizeDefaultPlayerName,
  saveLocale,
} from './utils/i18n';
import { sound } from './utils/sound';
import { getPlayerTheme } from './utils/theme';

function createLocalizedDefaultConfig(locale: Locale): GameConfig {
  const cfg = createDefaultConfig(2, true);
  return {
    ...cfg,
    players: cfg.players.map((p) => ({
      ...p,
      name: localizeDefaultPlayerName(p.name, locale),
    })),
  };
}

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>(() => detectInitialLocale());
  const t = TRANSLATIONS[locale];

  const [state, setState] = useState<GameState>(() =>
    createInitialGameState(createLocalizedDefaultConfig(detectInitialLocale())),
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
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [aiThinking, setAiThinking] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  // Temporizador opcional
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  // Sincroniza <html lang> e <title> com o idioma ativo
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.docTitle;
  }, [locale, t.docTitle]);

  const handleSwitchLocale = useCallback((nextLocale: Locale) => {
    setLocale(nextLocale);
    saveLocale(nextLocale);
    setShowLangMenu(false);
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        players: prev.config.players.map((p) => ({
          ...p,
          name: localizeDefaultPlayerName(p.name, nextLocale),
        })),
      },
    }));
  }, []);

  // Fecha o dropdown de idioma ao clicar fora
  useEffect(() => {
    if (!showLangMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        langMenuRef.current &&
        !langMenuRef.current.contains(e.target as Node)
      ) {
        setShowLangMenu(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [showLangMenu]);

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

  const wallsBuilt = useMemo(() => Object.keys(state.walls).length, [state.walls]);
  const lastMove = state.history.length > 0 ? state.history[state.history.length - 1] : null;
  const lastMoveText = lastMove ? formatMoveNotation(lastMove, locale) : null;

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
  }, [
    state.phase,
    state.pieces,
    state.walls,
    state.wallBreaksLeft,
    isHumanTurn,
    activePlayer.id,
  ]);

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
    setState({
      ...restored,
      config: {
        ...restored.config,
        players: restored.config.players.map((p) => ({
          ...p,
          name: localizeDefaultPlayerName(p.name, locale),
        })),
      },
    });
    setUndoStack((stack) => stack.slice(0, targetIdx));
    resetTurnSelection();
    setShowGameOverModal(false);
    setAiThinking(false);
  }, [undoStack, state.config.players, resetTurnSelection, locale]);

  const handleCellClick = useCallback(
    (coord: Coord) => {
      if (!isHumanTurn) return;

      if (state.phase === 'setup') {
        if (getPieceAt(state.pieces, coord)) return;
        const next = placeInitialPiece(state, coord);
        commitState(next, state, 'place');
        return;
      }

      if (state.phase !== 'playing') return;

      if (subPhase === 'idle' || subPhase === 'selecting-destination') {
        const clickedPiece = getPieceAt(state.pieces, coord);

        if (subPhase === 'selecting-destination' && selectedPiece) {
          const isReachable = reachableDestinations.some((d) =>
            sameCoord(d.coord, coord),
          );

          if (
            clickedPiece &&
            clickedPiece.id !== selectedPiece.id &&
            selectablePieceIds.has(clickedPiece.id)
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

          setSelectedPieceId(null);
          setSubPhase('idle');
          return;
        }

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
      subPhase,
      selectedPiece,
      reachableDestinations,
      selectablePieceIds,
      commitState,
    ],
  );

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

  const handleCancelMove = useCallback(() => {
    if (subPhase === 'selecting-wall') {
      setPendingMoveCoord(null);
      setSubPhase('selecting-destination');
    } else {
      resetTurnSelection();
    }
  }, [subPhase, resetTurnSelection]);

  // Turno automático da IA
  useEffect(() => {
    if (state.phase === 'gameover') return;
    if (!activePlayer.isAI) {
      setAiThinking(false);
      return;
    }

    setAiThinking(true);
    const delay = state.phase === 'setup' ? 360 : 460;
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

  // Atalhos de teclado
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
        if (showLangMenu) setShowLangMenu(false);
        else if (showSetupModal) setShowSetupModal(false);
        else if (showRulesModal) setShowRulesModal(false);
        else if (showGameOverModal) setShowGameOverModal(false);
        else handleCancelMove();
      } else if (e.key.toLowerCase() === 'r' && !showSetupModal) {
        setShowRulesModal((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showLangMenu, showSetupModal, showRulesModal, showGameOverModal, handleCancelMove]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      sound.enabled = !prev;
      return !prev;
    });
  };

  const statusBanner = useMemo(() => {
    if (state.phase === 'gameover') {
      const names = state.winnerIds
        .map((id) => state.config.players.find((p) => p.id === id)?.name)
        .join(t.andConj);
      return {
        tag: t.tagEnd,
        text: state.isDraw ? t.msgDraw(names) : t.msgWin(names),
      };
    }

    if (aiThinking || activePlayer.isAI) {
      return {
        tag: state.phase === 'setup' ? t.tagStart : t.tagTurn(state.turnNumber),
        text: t.msgThinking(activePlayer.name),
      };
    }

    if (state.phase === 'setup') {
      return {
        tag: t.tagPlace(state.setupIndex + 1, state.setupQueue.length),
        text: t.msgPlacePiece(activePlayer.name),
      };
    }

    if (subPhase === 'selecting-wall') {
      return {
        tag: t.tagStep2,
        text: t.msgBuildWall,
      };
    }

    if (subPhase === 'selecting-destination') {
      return {
        tag: t.tagStep1,
        text: t.msgMovePiece,
      };
    }

    return {
      tag: t.tagTurn(state.turnNumber),
      text: t.msgSelectPiece(activePlayer.name),
    };
  }, [state, activePlayer, aiThinking, subPhase, t]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
          <h1>WALL GO</h1>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="btn-top"
            disabled={undoStack.length === 0 || aiThinking}
            onClick={handleUndo}
            title={t.undoTitle}
          >
            ↶ <span className="btn-label">{t.undo}</span>
          </button>
          <button
            type="button"
            className="btn-top"
            onClick={handleRematch}
            title={t.restartTitle}
          >
            ↻ <span className="btn-label">{t.restart}</span>
          </button>
          <button
            type="button"
            className="btn-top btn-wood-primary"
            onClick={() => setShowSetupModal(true)}
          >
            {t.newGame}
          </button>
          <button
            type="button"
            className="btn-top"
            onClick={() => setShowRulesModal(true)}
          >
            {t.rules}
          </button>
          <div className="lang-dropdown" ref={langMenuRef}>
            <button
              type="button"
              className={`btn-top lang-trigger ${showLangMenu ? 'is-open' : ''}`}
              onClick={() => setShowLangMenu((v) => !v)}
              title={t.switchLangTitle}
              aria-label={t.switchLangTitle}
              aria-haspopup="listbox"
              aria-expanded={showLangMenu}
            >
              <span>{locale === 'pt-BR' ? 'PT-BR' : 'EN'}</span>
              <span className="lang-caret" aria-hidden="true">▾</span>
            </button>

            {showLangMenu && (
              <div className="lang-menu" role="listbox" aria-label={t.switchLangTitle}>
                <button
                  type="button"
                  role="option"
                  aria-selected={locale === 'pt-BR'}
                  className={`lang-option ${locale === 'pt-BR' ? 'is-selected' : ''}`}
                  onClick={() => handleSwitchLocale('pt-BR')}
                >
                  <span>Português (BR)</span>
                  {locale === 'pt-BR' && <span className="lang-check">✓</span>}
                </button>
                <button
                  type="button"
                  role="option"
                  aria-selected={locale === 'en'}
                  className={`lang-option ${locale === 'en' ? 'is-selected' : ''}`}
                  onClick={() => handleSwitchLocale('en')}
                >
                  <span>English</span>
                  {locale === 'en' && <span className="lang-check">✓</span>}
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn-top icon-only"
            onClick={toggleSound}
            title={soundEnabled ? t.mute : t.unmute}
            aria-label={soundEnabled ? t.mute : t.unmute}
          >
            {soundEnabled ? '🔊' : '🔇'}
          </button>
        </div>
      </header>

      <main className="table-stage">
        <section className="hud-panel" aria-label="Score and turn status">
          <div className="players-strip">
            {state.config.players.map((player) => {
              const theme = getPlayerTheme(state.config.players, player.id);
              const score = scores.find((s) => s.playerId === player.id);
              const isActive =
                state.phase !== 'gameover' && activePlayer.id === player.id;
              const isWinner =
                state.phase === 'gameover' &&
                state.winnerIds.includes(player.id);

              return (
                <div
                  key={player.id}
                  className={[
                    'player-pill',
                    isActive ? 'is-active' : '',
                    isWinner ? 'is-winner' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{
                    ['--p-color' as string]: theme.primary,
                    ['--p-bright' as string]: theme.bright,
                    ['--p-bg' as string]: theme.territoryBg,
                  }}
                >
                  <span className="player-disc" />
                  <div className="player-info">
                    <div className="player-title-row">
                      <strong>{player.name}</strong>
                      {player.isAI && (
                        <span className="ai-chip">
                          {t.difficulty[player.aiDifficulty]}
                        </span>
                      )}
                    </div>
                    {score && score.largestTerritory > 0 ? (
                      <span className="player-sub">
                        {t.largestArea(score.largestTerritory)}
                      </span>
                    ) : (
                      <span className="player-sub">
                        {isActive ? t.yourTurn : t.waiting}
                      </span>
                    )}
                  </div>
                  <div className="player-pts">
                    <span>{score?.totalSquares ?? 0}</span>
                    <small>{t.pts}</small>
                  </div>

                  {isActive && secondsLeft !== null && (
                    <div className="pill-timer" aria-label={`${secondsLeft}s`}>
                      <div
                        className={`pill-timer-bar ${secondsLeft <= 10 ? 'is-low' : ''}`}
                        style={{
                          width: `${(secondsLeft / (state.config.turnTimeSeconds ?? 60)) * 100}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div
            className="turn-strip"
            style={{ ['--active-color' as string]: activeTheme.primary }}
          >
            <div className="turn-strip-copy">
              <span className="turn-tag">{statusBanner.tag}</span>
              <span className="turn-msg">{statusBanner.text}</span>
            </div>

            <div className="turn-strip-actions">
              {subPhase === 'selecting-wall' && (
                <button
                  type="button"
                  className="btn-strip"
                  onClick={handleCancelMove}
                >
                  {t.back}
                </button>
              )}

              {state.phase === 'gameover' && (
                <button
                  type="button"
                  className="btn-strip btn-strip-accent"
                  onClick={() => setShowGameOverModal(true)}
                >
                  {t.viewScore}
                </button>
              )}
            </div>
          </div>

          <div className="hud-meta">
            <span>{t.wallsCount(wallsBuilt)}</span>
            {lastMoveText && (
              <span className="hud-last-move" title={lastMoveText}>
                {t.lastMovePrefix} {lastMoveText}
              </span>
            )}
          </div>
        </section>

        <section className="board-wrap">
          <Board
            state={state}
            t={t}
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
      </main>

      {showSetupModal && (
        <SetupModal
          currentConfig={state.config}
          t={t}
          onStart={handleStartNewGame}
          onClose={() => setShowSetupModal(false)}
        />
      )}

      {showRulesModal && (
        <RulesModal t={t} onClose={() => setShowRulesModal(false)} />
      )}

      {showGameOverModal && state.phase === 'gameover' && (
        <GameOverModal
          state={state}
          scores={scores}
          t={t}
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
