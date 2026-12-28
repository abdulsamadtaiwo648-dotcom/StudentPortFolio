import AsyncStorage from '@react-native-async-storage/async-storage';

import { EMPTY_STATE } from '../core/store';
import type { MemoryState } from '../core/types';

const STORAGE_KEY = 'memora.state.v1';

function isMemoryState(value: unknown): value is MemoryState {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<MemoryState>;
  return Array.isArray(candidate.memories) && Array.isArray(candidate.actions);
}

/** Loads saved memories. Corrupt data is ignored rather than crashing the app. */
export async function loadState(): Promise<MemoryState> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (raw === null) return EMPTY_STATE;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isMemoryState(parsed) ? parsed : EMPTY_STATE;
  } catch {
    return EMPTY_STATE;
  }
}

export async function saveState(state: MemoryState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export async function clearState(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
