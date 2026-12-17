export const MAX_UNDO_STEPS = 5;

export function pushUndoSnapshot<T>(history: readonly T[], snapshot: T, limit = MAX_UNDO_STEPS): T[] {
  return [...history, snapshot].slice(-limit);
}

export function takeLastUndoSnapshot<T>(history: readonly T[]): { history: T[]; snapshot: T | undefined } {
  if (history.length === 0) return { history: [], snapshot: undefined };
  return { history: history.slice(0, -1), snapshot: history[history.length - 1] };
}
