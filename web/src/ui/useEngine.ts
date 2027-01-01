import { useCallback, useRef, useState } from 'react';
import { Engine } from '../engine/client';

export type EngineState =
  | { kind: 'asleep' }
  | { kind: 'loading'; progress: number }
  | { kind: 'ready' }
  | { kind: 'failed'; message: string };

/** Loads the models on first use, so that opening the page costs nothing. */
export function useEngine() {
  const [state, setState] = useState<EngineState>({ kind: 'asleep' });
  const loading = useRef<Promise<Engine> | null>(null);

  const wake = useCallback((): Promise<Engine> => {
    loading.current ??= (async () => {
      const engine = new Engine();
      setState({ kind: 'loading', progress: 0 });
      try {
        await engine.load((loaded, total) => {
          setState({ kind: 'loading', progress: total ? Math.min(1, loaded / total) : 0 });
        });
      } catch (error) {
        loading.current = null; // Allows another try.
        setState({ kind: 'failed', message: (error as Error).message });
        throw error;
      }
      setState({ kind: 'ready' });
      return engine;
    })();
    return loading.current;
  }, []);

  return { state, wake };
}
