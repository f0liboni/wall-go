import { chooseAIInitialPlacement, chooseAITurn } from './ai';
import { Coord, Difficulty, FullTurnAction, GameState } from './types';

export type AIWorkerRequest =
  | {
      id: number;
      kind: 'initialPlacement';
      state: GameState;
      difficulty: Difficulty;
    }
  | {
      id: number;
      kind: 'turn';
      state: GameState;
      difficulty: Difficulty;
    };

export type AIWorkerResponse =
  | {
      id: number;
      kind: 'initialPlacement';
      result: Coord;
    }
  | {
      id: number;
      kind: 'turn';
      result: FullTurnAction | null;
    };

const workerSelf = self as unknown as {
  onmessage: ((event: MessageEvent<AIWorkerRequest>) => void) | null;
  postMessage: (message: AIWorkerResponse) => void;
};

workerSelf.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const req = event.data;
  if (req.kind === 'initialPlacement') {
    const result = chooseAIInitialPlacement(req.state, req.difficulty);
    workerSelf.postMessage({ id: req.id, kind: 'initialPlacement', result });
  } else {
    const result = chooseAITurn(req.state, req.difficulty);
    workerSelf.postMessage({ id: req.id, kind: 'turn', result });
  }
};
