import type { ActionItem } from './types';

export interface ScheduleOrder {
  actionId: string;
  title: string;
  /** ISO instant the reminder is for. */
  dueAt: string;
  /** When true, the reminder is already overdue and should fire immediately. */
  overdue: boolean;
}

export interface CancelOrder {
  actionId: string;
  notificationId: string;
}

export interface ReminderPlan {
  /** Scheduled notifications that are no longer wanted or are out of date. */
  cancel: CancelOrder[];
  /** Reminders that must be scheduled now. */
  schedule: ScheduleOrder[];
}

/**
 * Decides which OS notifications to cancel and create so that they match the stored actions.
 * Pure and idempotent: once the results are recorded, planning again yields an empty plan.
 */
export function planReminders(actions: readonly ActionItem[], now: Date): ReminderPlan {
  const cancel: CancelOrder[] = [];
  const schedule: ScheduleOrder[] = [];

  for (const action of actions) {
    const wantsReminder = action.status === 'pending' && action.dueAt !== null;
    const dueAt = action.dueAt;

    if (!wantsReminder || dueAt === null) {
      if (action.notificationId) cancel.push({ actionId: action.id, notificationId: action.notificationId });
      continue;
    }

    const alreadyScheduled = action.scheduledFor === dueAt && action.notificationId !== null;
    if (alreadyScheduled) continue;

    // The reminder for this exact instant already fired (overdue, delivered once). Do not repeat it.
    const alreadyDelivered = action.scheduledFor === dueAt;
    if (action.notificationId) cancel.push({ actionId: action.id, notificationId: action.notificationId });
    if (alreadyDelivered) continue;

    const overdue = Date.parse(dueAt) <= now.getTime();
    schedule.push({ actionId: action.id, title: action.title, dueAt, overdue });
  }

  return { cancel, schedule };
}
