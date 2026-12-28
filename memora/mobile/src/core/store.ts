import type { ActionItem, CaptureSource, Interpretation, MemoryEntry, MemoryState } from './types';

export const EMPTY_STATE: MemoryState = { memories: [], actions: [] };

export function createId(prefix: string, now: Date): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${now.getTime().toString(36)}${random}`;
}

export interface CaptureRequest {
  interpretation: Interpretation;
  source: CaptureSource;
  /** Title the user confirmed. Overrides the interpreted action wording. */
  confirmedAction: string;
  /** Confirmed due instant, or null to save without a reminder time. */
  confirmedDueAt: string | null;
  /** Category the user confirmed. */
  confirmedCategory: MemoryEntry['category'];
}

export type CaptureValidation = { ok: true } | { ok: false; reason: string };

export function validateCapture(request: CaptureRequest): CaptureValidation {
  const text = request.interpretation.originalText.trim();
  if (text.length === 0) {
    return { ok: false, reason: 'Nothing was captured.' };
  }
  if (text.length > 2000) {
    return { ok: false, reason: 'Captures must be 2000 characters or fewer.' };
  }
  if (request.interpretation.isReminder && request.confirmedAction.trim().length === 0) {
    return { ok: false, reason: 'Describe what you need to do.' };
  }
  if (request.confirmedAction.length > 200) {
    return { ok: false, reason: 'Keep the action under 200 characters.' };
  }
  if (request.confirmedDueAt !== null && Number.isNaN(Date.parse(request.confirmedDueAt))) {
    return { ok: false, reason: 'The reminder time is not valid.' };
  }
  return { ok: true };
}

export interface CaptureResult {
  state: MemoryState;
  memory: MemoryEntry;
  action: ActionItem | null;
}

/** Saves a confirmed capture. Pure: returns a new state and never mutates the input. */
export function applyCapture(state: MemoryState, request: CaptureRequest, now: Date): CaptureResult {
  const memoryId = createId('mem', now);
  const actionId = request.interpretation.isReminder ? createId('act', now) : null;
  const createdAt = now.toISOString();

  const action: ActionItem | null = actionId
    ? {
        id: actionId,
        memoryId,
        title: request.confirmedAction.trim(),
        category: request.confirmedCategory,
        dueAt: request.confirmedDueAt,
        status: 'pending',
        hazard: request.interpretation.hazard,
        scheduledFor: null,
        notificationId: null,
        createdAt,
        completedAt: null,
      }
    : null;

  const memory: MemoryEntry = {
    id: memoryId,
    text: request.interpretation.originalText.trim(),
    createdAt,
    category: request.confirmedCategory,
    entities: request.interpretation.entities,
    source: request.source,
    actionId,
  };

  return {
    state: {
      memories: [memory, ...state.memories],
      actions: action ? [action, ...state.actions] : state.actions,
    },
    memory,
    action,
  };
}

function mapAction(state: MemoryState, actionId: string, change: (action: ActionItem) => ActionItem): MemoryState {
  return {
    ...state,
    actions: state.actions.map((action) => (action.id === actionId ? change(action) : action)),
  };
}

export function completeAction(state: MemoryState, actionId: string, now: Date): MemoryState {
  return mapAction(state, actionId, (action) => ({
    ...action,
    status: 'done',
    completedAt: now.toISOString(),
  }));
}

/** Moves a pending reminder later. Starts from the later of its due time and now. */
export function snoozeAction(state: MemoryState, actionId: string, minutes: number, now: Date): MemoryState {
  return mapAction(state, actionId, (action) => {
    const base = action.dueAt !== null ? Math.max(Date.parse(action.dueAt), now.getTime()) : now.getTime();
    return { ...action, status: 'pending', dueAt: new Date(base + minutes * 60_000).toISOString() };
  });
}

/** Sets a time on an action that was saved without one. */
export function setActionDueAt(state: MemoryState, actionId: string, dueAt: string): MemoryState {
  return mapAction(state, actionId, (action) => ({ ...action, dueAt, status: 'pending', completedAt: null }));
}

export function recordScheduling(
  state: MemoryState,
  actionId: string,
  scheduling: { notificationId: string | null; scheduledFor: string | null },
): MemoryState {
  return mapAction(state, actionId, (action) => ({
    ...action,
    notificationId: scheduling.notificationId,
    scheduledFor: scheduling.scheduledFor,
  }));
}

export function deleteMemory(state: MemoryState, memoryId: string): MemoryState {
  const memory = state.memories.find((item) => item.id === memoryId);
  return {
    memories: state.memories.filter((item) => item.id !== memoryId),
    actions: state.actions.filter((action) => action.id !== memory?.actionId && action.memoryId !== memoryId),
  };
}
