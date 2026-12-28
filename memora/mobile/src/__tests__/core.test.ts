import { applyCapture, completeAction, snoozeAction, validateCapture, type CaptureRequest } from '../core/store';
import { planReminders } from '../core/reminderPlan';
import { formatDueLabel, formatClock, localTimeToIso } from '../core/format';
import { searchMemories } from '../core/search';
import { interpretInstruction } from '../core/interpret';
import { EMPTY_STATE } from '../core/store';
import type { ActionItem, MemoryState } from '../core/types';

const NOW = new Date(2026, 11, 30, 10, 0, 0);

function request(text: string, overrides: Partial<CaptureRequest> = {}): CaptureRequest {
  const interpretation = interpretInstruction(text, NOW);
  return {
    interpretation,
    source: 'text',
    confirmedAction: interpretation.action,
    confirmedDueAt: interpretation.dueAt,
    confirmedCategory: interpretation.category,
    ...overrides,
  };
}

function action(overrides: Partial<ActionItem> = {}): ActionItem {
  return {
    id: 'act_1',
    memoryId: 'mem_1',
    title: 'Spread the clothes',
    category: 'Household',
    dueAt: new Date(NOW.getTime() + 5 * 60_000).toISOString(),
    status: 'pending',
    hazard: false,
    scheduledFor: null,
    notificationId: null,
    createdAt: NOW.toISOString(),
    completedAt: null,
    ...overrides,
  };
}

describe('validateCapture', () => {
  it('rejects an empty capture', () => {
    expect(validateCapture(request('   '))).toEqual({ ok: false, reason: 'Nothing was captured.' });
  });

  it('requires an action wording for reminders', () => {
    const result = validateCapture(request('Remind me to', { confirmedAction: '  ' }));
    expect(result.ok).toBe(false);
  });

  it('rejects invalid due instants', () => {
    expect(validateCapture(request('Remind me to rest in 5 minutes', { confirmedDueAt: 'not a date' })).ok).toBe(false);
  });

  it('accepts a valid reminder', () => {
    expect(validateCapture(request('Remind me to rest in 5 minutes')).ok).toBe(true);
  });
});

describe('applyCapture', () => {
  it('saves the memory and a pending action with the confirmed values', () => {
    const { state, memory, action: saved } = applyCapture(
      EMPTY_STATE,
      request('Remind me to spread the clothes in five minutes', { confirmedAction: 'Hang the clothes' }),
      NOW,
    );
    expect(state.memories).toHaveLength(1);
    expect(state.actions).toHaveLength(1);
    expect(memory.actionId).toBe(saved?.id);
    expect(saved?.title).toBe('Hang the clothes');
    expect(saved?.status).toBe('pending');
    expect(saved?.hazard).toBe(false);
  });

  it('carries the hazard flag from a cooking instruction into the action', () => {
    const { action: saved } = applyCapture(
      EMPTY_STATE,
      request("I'm cooking. Remind me to turn off the stove in five minutes"),
      NOW,
    );
    expect(saved?.hazard).toBe(true);
  });

  it('saves a plain note without an action', () => {
    const { state, action: saved } = applyCapture(EMPTY_STATE, request('Python lists are mutable'), NOW);
    expect(saved).toBeNull();
    expect(state.actions).toHaveLength(0);
    expect(state.memories[0].category).toBe('Note');
  });

  it('does not mutate the previous state', () => {
    const before: MemoryState = { memories: [], actions: [] };
    applyCapture(before, request('Remind me to rest in 5 minutes'), NOW);
    expect(before.memories).toHaveLength(0);
  });
});

describe('completing and snoozing', () => {
  const base: MemoryState = { memories: [], actions: [action()] };

  it('marks an action done with a completion time', () => {
    const next = completeAction(base, 'act_1', NOW);
    expect(next.actions[0].status).toBe('done');
    expect(next.actions[0].completedAt).toBe(NOW.toISOString());
  });

  it('snoozes from the later of due time and now', () => {
    const overdue = { ...base, actions: [action({ dueAt: new Date(NOW.getTime() - 60 * 60_000).toISOString() })] };
    const next = snoozeAction(overdue, 'act_1', 10, NOW);
    expect(next.actions[0].dueAt).toBe(new Date(NOW.getTime() + 10 * 60_000).toISOString());
  });
});

describe('planReminders', () => {
  it('schedules a future pending reminder', () => {
    const plan = planReminders([action()], NOW);
    expect(plan.schedule).toEqual([
      expect.objectContaining({ actionId: 'act_1', overdue: false }),
    ]);
    expect(plan.cancel).toEqual([]);
  });

  it('is idempotent once a reminder is scheduled for its due time', () => {
    const due = new Date(NOW.getTime() + 5 * 60_000).toISOString();
    const plan = planReminders([action({ scheduledFor: due, notificationId: 'n1' })], NOW);
    expect(plan.schedule).toEqual([]);
    expect(plan.cancel).toEqual([]);
  });

  it('cancels and reschedules when the due time changed (snooze)', () => {
    const oldDue = new Date(NOW.getTime() + 5 * 60_000).toISOString();
    const current = [action({ scheduledFor: oldDue, notificationId: 'n1' })];
    const unchanged = planReminders(current, NOW);
    const snoozed = snoozeAction({ memories: [], actions: current }, 'act_1', 10, NOW);
    const replan = planReminders(snoozed.actions, NOW);
    expect(unchanged.schedule).toEqual([]);
    expect(replan.cancel).toEqual([{ actionId: 'act_1', notificationId: 'n1' }]);
    expect(replan.schedule).toHaveLength(1);
  });

  it('cancels reminders that were completed', () => {
    const plan = planReminders([action({ status: 'done', notificationId: 'n9' })], NOW);
    expect(plan.cancel).toEqual([{ actionId: 'act_1', notificationId: 'n9' }]);
    expect(plan.schedule).toEqual([]);
  });

  it('fires overdue reminders immediately once, after app downtime', () => {
    const overdueDue = new Date(NOW.getTime() - 30 * 60_000).toISOString();
    const first = planReminders([action({ dueAt: overdueDue })], NOW);
    expect(first.schedule).toEqual([expect.objectContaining({ overdue: true })]);
    const delivered = planReminders([action({ dueAt: overdueDue, scheduledFor: overdueDue, notificationId: null })], NOW);
    expect(delivered.schedule).toEqual([]);
  });

  it('never schedules reminders without a time', () => {
    const plan = planReminders([action({ dueAt: null })], NOW);
    expect(plan.schedule).toEqual([]);
  });
});

describe('formatting', () => {
  it('labels times in local terms', () => {
    expect(formatClock(new Date(2026, 11, 30, 0, 5))).toBe('12:05 AM');
    expect(formatClock(new Date(2026, 11, 30, 13, 30))).toBe('1:30 PM');
    expect(formatDueLabel(new Date(2026, 11, 30, 15, 0).toISOString(), NOW)).toBe('Today, 3:00 PM');
    expect(formatDueLabel(new Date(2026, 11, 31, 9, 0).toISOString(), NOW)).toBe('Tomorrow, 9:00 AM');
    expect(formatDueLabel(null, NOW)).toBe('No time set');
  });

  it('validates typed times', () => {
    expect(localTimeToIso(0, '25:00', NOW)).toBeNull();
    expect(localTimeToIso(1, '08:30', NOW)).toBe(new Date(2026, 11, 31, 8, 30).toISOString());
  });
});

describe('searchMemories', () => {
  let state: MemoryState;
  beforeAll(() => {
    state = EMPTY_STATE;
    state = applyCapture(state, request('Python decorators wrap functions', { confirmedDueAt: null }), new Date(2026, 11, 29, 18, 0)).state;
    state = applyCapture(state, request('Remind me to spread the clothes in five minutes'), NOW).state;
    state = applyCapture(state, request('I promised Ada I would send the invoice'), NOW).state;
  });

  it('returns only stored memories that match', () => {
    const outcome = searchMemories('python', state, NOW);
    expect(outcome.hits).toHaveLength(1);
    expect(outcome.hits[0].memory.text).toContain('Python');
  });

  it('returns nothing rather than inventing a recollection', () => {
    expect(searchMemories('kubernetes', state, NOW).hits).toEqual([]);
  });

  it('limits results by yesterday', () => {
    const outcome = searchMemories('what did I capture yesterday', state, NOW);
    expect(outcome.hits.map((hit) => hit.memory.text)).toEqual(['Python decorators wrap functions']);
  });

  it('finds promises by keyword', () => {
    expect(searchMemories('what did I promise', state, NOW).hits[0].memory.text).toContain('promised');
  });

  it('lists pending actions for "what was I supposed to do"', () => {
    const titles = searchMemories('what was I supposed to do', state, NOW).hits.map((hit) => hit.action?.title);
    expect(titles).toContain('Spread the clothes');
  });

  it('asks for a keyword when the query has none', () => {
    expect(searchMemories('the a an', state, NOW).hits).toEqual([]);
  });
});
