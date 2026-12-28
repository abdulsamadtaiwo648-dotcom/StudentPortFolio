/** Categories MEMORA uses to group captured information. */
export const CATEGORIES = [
  'Personal action',
  'Household',
  'Work',
  'Health',
  'Shopping',
  'Note',
] as const;

export type Category = (typeof CATEGORIES)[number];

export type CaptureSource = 'voice' | 'text';

export type ActionStatus = 'pending' | 'done';

/** Something the user said or typed and chose to keep. */
export interface MemoryEntry {
  id: string;
  /** The words exactly as captured. */
  text: string;
  /** ISO-8601 UTC instant the memory was created. */
  createdAt: string;
  category: Category;
  /** Key facts pulled out of the text, such as the stated time. */
  entities: string[];
  source: CaptureSource;
  actionId: string | null;
}

/** A thing the user intends to do, optionally with a due instant. */
export interface ActionItem {
  id: string;
  memoryId: string;
  title: string;
  category: Category;
  /** ISO-8601 UTC instant, or null when the user has not given a time. Never guessed. */
  dueAt: string | null;
  status: ActionStatus;
  hazard: boolean;
  /** Due instant the reminder was last scheduled for; used to detect changes. */
  scheduledFor: string | null;
  /** Identifier of the currently scheduled OS notification, if any. */
  notificationId: string | null;
  createdAt: string;
  completedAt: string | null;
}

/** The result of understanding one captured instruction. Shown to the user before saving. */
export interface Interpretation {
  originalText: string;
  isReminder: boolean;
  /** Cleaned action wording, e.g. "Spread the clothes". Empty when not a reminder. */
  action: string;
  category: Category;
  /** ISO-8601 UTC instant, or null when no time could be stated with confidence. */
  dueAt: string | null;
  /** The phrase the time was understood from, e.g. "in five minutes". */
  timeText: string | null;
  /** True when the user asked for a reminder but gave no usable time. */
  needsTime: boolean;
  hazard: boolean;
  entities: string[];
  /** Plain-language notes about assumptions made, shown to the user. */
  notes: string[];
}

export interface MemoryState {
  memories: MemoryEntry[];
  actions: ActionItem[];
}
