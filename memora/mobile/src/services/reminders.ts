import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import { planReminders } from '../core/reminderPlan';
import type { ActionItem } from '../core/types';

export const REMINDER_CHANNEL_ID = 'reminders';
export const REMINDER_CATEGORY_ID = 'memora-reminder';
export const ACTION_DONE = 'memora-done';
export const ACTION_SNOOZE = 'memora-snooze';
export const SNOOZE_MINUTES = 10;

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

export interface ScheduledRecord {
  actionId: string;
  notificationId: string | null;
  scheduledFor: string | null;
}

/** Creates the Android channel and the iOS/Android action buttons. Safe to call repeatedly. */
export async function configureReminders(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Reminders',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF6B2C',
    });
  }

  await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY_ID, [
    { identifier: ACTION_DONE, buttonTitle: 'Done', options: { opensAppToForeground: false } },
    {
      identifier: ACTION_SNOOZE,
      buttonTitle: `Snooze ${SNOOZE_MINUTES} min`,
      options: { opensAppToForeground: false },
    },
  ]);
}

function toPermission(status: string): ReminderPermission {
  if (status === 'granted') return 'granted';
  if (status === 'denied') return 'denied';
  return 'undetermined';
}

export async function getReminderPermission(): Promise<ReminderPermission> {
  const response = await Notifications.getPermissionsAsync();
  return toPermission(response.status);
}

export async function requestReminderPermission(): Promise<ReminderPermission> {
  const response = await Notifications.requestPermissionsAsync();
  return toPermission(response.status);
}

/**
 * Brings OS-scheduled notifications in line with stored actions.
 * Returns the notification records the caller should store.
 */
export async function syncReminders(actions: readonly ActionItem[], now: Date): Promise<ScheduledRecord[]> {
  const plan = planReminders(actions, now);
  const records: ScheduledRecord[] = [];

  for (const order of plan.cancel) {
    try {
      await Notifications.cancelScheduledNotificationAsync(order.notificationId);
    } catch {
      // The notification may already have been delivered or removed by the system.
    }
    records.push({ actionId: order.actionId, notificationId: null, scheduledFor: null });
  }

  for (const order of plan.schedule) {
    const dueDate = new Date(order.dueAt);
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: order.overdue ? `Overdue: ${order.title}` : order.title,
        body: 'MEMORA reminder',
        data: { actionId: order.actionId },
        categoryIdentifier: REMINDER_CATEGORY_ID,
        sound: 'default',
      },
      trigger: order.overdue
        ? null
        : {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: dueDate,
            channelId: REMINDER_CHANNEL_ID,
          },
    });
    records.push({ actionId: order.actionId, notificationId, scheduledFor: order.dueAt });
  }

  return records;
}

export async function cancelAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
