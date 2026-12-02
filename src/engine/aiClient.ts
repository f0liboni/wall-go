import { chooseAIInitialPlacement, chooseAITurn } from './ai';
import type { AIWorkerRequest, AIWorkerResponse } from './ai.worker';
import { Coord, Difficulty, FullTurnAction, GameState } from './types';

type PendingResolver = {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
};

let worker: Worker | null = null;
let workerFailed = false;
let nextRequestId = 1;
const pending = new Map<number, PendingResolver>();

function getWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (!worker) {
    try {
      worker = new Worker(new URL('./ai.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<AIWorkerResponse>) => {
        const res = event.data;
        const entry = pending.get(res.id);
        if (!entry) return;
        pending.delete(res.id);
        entry.resolve(res.result);
      };
      worker.onerror = (err) => {
        workerFailed = true;
        worker?.terminate();
        worker = null;
        for (const entry of pending.values()) {
          entry.reject(err);
        }
        pending.clear();
      };
    } catch {
      workerFailed = true;
      return null;
    }
  }
  return worker;
}

function sendWorkerRequest<T>(
  request: Omit<AIWorkerRequest, 'id'>,
  fallback: () => T,
): Promise<T> {
  const w = getWorker();
  if (!w) {
    return Promise.resolve(fallback());
  }

  const id = nextRequestId++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, {
      resolve: resolve as (value: unknown) => void,
      reject,
    });
    w.postMessage({ ...request, id } as AIWorkerRequest);
  }).catch(() => fallback());
}

export function chooseAIInitialPlacementAsync(
  state: GameState,
  difficulty: Difficulty,
): Promise<Coord> {
  return sendWorkerRequest(
    { kind: 'initialPlacement', state, difficulty },
    () => chooseAIInitialPlacement(state, difficulty),
  );
}

export function chooseAITurnAsync(
  state: GameState,
  difficulty: Difficulty,
): Promise<FullTurnAction | null> {
  return sendWorkerRequest(
    { kind: 'turn', state, difficulty },
    () => chooseAITurn(state, difficulty),
  );
}
