import type { EngineState } from './useEngine';

interface Props {
  engine: EngineState;
  /** Number of cats in view, or null when nothing has been analysed. */
  catCount: number | null;
}

/** Speaks up only when the picture does not already say it. */
export function Status({ engine, catCount }: Props) {
  let message = '';
  if (engine.kind === 'loading') message = `Chargement ${Math.round(engine.progress * 100)} %`;
  else if (engine.kind === 'failed') message = engine.message;
  else if (catCount === 0) message = 'Aucun chat';
  return <p className="status" role="status">{message}</p>;
}
