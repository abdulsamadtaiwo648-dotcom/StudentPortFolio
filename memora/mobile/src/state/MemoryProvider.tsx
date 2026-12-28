import * as Notifications from 'expo-notifications';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { applyCapture, completeAction, deleteMemory, EMPTY_STATE, recordScheduling, setActionDueAt, snoozeAction, validateCapture, type CaptureRequest } from '../core/store';
import type { ActionItem, MemoryEntry, MemoryState } from '../core/types';
import { loadState, saveState, clearState } from '../services/storage';
import {
  ACTION_DONE,
  ACTION_SNOOZE,
  SNOOZE_MINUTES,
  cancelAllReminders,
  configureReminders,
  getReminderPermission,
  requestReminderPermission,
  syncReminders,
  type ReminderPermission,
} from '../services/reminders';

export type SaveResult =
  | { ok: true; memory: MemoryEntry; action: ActionItem | null }
  | { ok: false; reason: string };

export interface MemoryContextValue {
  ready: boolean;
  memories: MemoryEntry[];
  actions: ActionItem[];
  reminderPermission: ReminderPermission;
  requestReminders: () => Promise<ReminderPermission>;
  saveCapture: (request: CaptureRequest) => Promise<SaveResult>;
  completeReminder: (actionId: string) => void;
  snoozeReminder: (actionId: string, minutes?: number) => void;
  setReminderTime: (actionId: string, dueAt: string) => void;
  deleteEntry: (memoryId: string) => void;
  clearEverything: () => Promise<void>;
}

const MemoryContext = createContext<MemoryContextValue | null>(null);

export function MemoryProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MemoryState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);
  const [reminderPermission, setReminderPermission] = useState<ReminderPermission>('undetermined');
  const [syncTick, setSyncTick] = useState(0);
  const syncing = useRef(false);
  const syncQueued = useRef(false);
  const lastHandledResponse = useRef<string | null>(null);

  // Load saved data and prepare notification channels once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await configureReminders().catch(() => undefined);
      const [loaded, permission] = await Promise.all([
        loadState(),
        getReminderPermission().catch(() => 'undetermined' as const),
      ]);
      if (cancelled) return;
      setState(loaded);
      setReminderPermission(permission);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist every change once the saved data has loaded.
  useEffect(() => {
    if (!ready) return;
    saveState(state).catch(() => undefined);
  }, [ready, state]);

  // Keep OS notifications matched to stored actions. Serialised: a change made during a sync triggers one more pass.
  useEffect(() => {
    if (!ready) return;
    if (syncing.current) {
      syncQueued.current = true;
      return;
    }
    syncing.current = true;
    (async () => {
      try {
        const records = await syncReminders(state.actions, new Date());
        if (records.length > 0) {
          setState((current) =>
            records.reduce(
              (next, record) =>
                recordScheduling(next, record.actionId, {
                  notificationId: record.notificationId,
                  scheduledFor: record.scheduledFor,
                }),
              current,
            ),
          );
        }
      } catch {
        // Notifications unavailable (for example, permission denied). Data is kept and retried later.
      } finally {
        syncing.current = false;
        if (syncQueued.current) {
          syncQueued.current = false;
          setSyncTick((tick) => tick + 1);
        }
      }
    })();
  }, [ready, state, syncTick]);

  // Act on Done / Snooze taken from a notification.
  const handleResponse = useCallback((identifier: string, actionId: string | undefined) => {
    if (!actionId) return;
    if (identifier === ACTION_DONE) {
      setState((current) => completeAction(current, actionId, new Date()));
    } else if (identifier === ACTION_SNOOZE) {
      setState((current) => snoozeAction(current, actionId, SNOOZE_MINUTES, new Date()));
    }
  }, []);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as { actionId?: string } | undefined;
      handleResponse(response.actionIdentifier, data?.actionId);
    });
    return () => subscription.remove();
  }, [handleResponse]);

  // A response that arrived while the app was closed is handled once, on the next launch.
  useEffect(() => {
    if (!ready) return;
    (async () => {
      const last = await Notifications.getLastNotificationResponseAsync();
      if (!last) return;
      const identifier = last.notification.request.identifier;
      if (lastHandledResponse.current === identifier) return;
      lastHandledResponse.current = identifier;
      const data = last.notification.request.content.data as { actionId?: string } | undefined;
      handleResponse(last.actionIdentifier, data?.actionId);
    })().catch(() => undefined);
  }, [ready, handleResponse]);

  const requestReminders = useCallback(async () => {
    const permission = await requestReminderPermission();
    setReminderPermission(permission);
    return permission;
  }, []);

  const saveCapture = useCallback(
    async (request: CaptureRequest): Promise<SaveResult> => {
      const validation = validateCapture(request);
      if (!validation.ok) return { ok: false, reason: validation.reason };

      if (request.confirmedDueAt !== null && reminderPermission !== 'granted') {
        const permission = await requestReminderPermission().catch(() => 'undetermined' as const);
        setReminderPermission(permission);
      }

      const now = new Date();
      let created: { memory: MemoryEntry; action: ActionItem | null } | null = null;
      setState((current) => {
        const result = applyCapture(current, request, now);
        created = { memory: result.memory, action: result.action };
        return result.state;
      });
      if (created === null) return { ok: false, reason: 'Could not save. Try again.' };
      const saved: { memory: MemoryEntry; action: ActionItem | null } = created;
      return { ok: true, memory: saved.memory, action: saved.action };
    },
    [reminderPermission],
  );

  const completeReminder = useCallback((actionId: string) => {
    setState((current) => completeAction(current, actionId, new Date()));
  }, []);

  const snoozeReminder = useCallback((actionId: string, minutes: number = SNOOZE_MINUTES) => {
    setState((current) => snoozeAction(current, actionId, minutes, new Date()));
  }, []);

  const setReminderTime = useCallback((actionId: string, dueAt: string) => {
    setState((current) => setActionDueAt(current, actionId, dueAt));
  }, []);

  const deleteEntry = useCallback((memoryId: string) => {
    setState((current) => deleteMemory(current, memoryId));
  }, []);

  const clearEverything = useCallback(async () => {
    await cancelAllReminders().catch(() => undefined);
    await clearState();
    setState(EMPTY_STATE);
  }, []);

  const value = useMemo<MemoryContextValue>(
    () => ({
      ready,
      memories: state.memories,
      actions: state.actions,
      reminderPermission,
      requestReminders,
      saveCapture,
      completeReminder,
      snoozeReminder,
      setReminderTime,
      deleteEntry,
      clearEverything,
    }),
    [ready, state, reminderPermission, requestReminders, saveCapture, completeReminder, snoozeReminder, setReminderTime, deleteEntry, clearEverything],
  );

  return <MemoryContext.Provider value={value}>{children}</MemoryContext.Provider>;
}

export function useMemoryStore(): MemoryContextValue {
  const context = useContext(MemoryContext);
  if (!context) {
    throw new Error('useMemoryStore must be used inside MemoryProvider');
  }
  return context;
}
