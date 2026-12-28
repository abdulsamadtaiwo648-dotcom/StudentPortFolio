import type { ActionItem, MemoryEntry, MemoryState } from './types';

export interface SearchHit {
  memory: MemoryEntry;
  action: ActionItem | null;
  score: number;
}

export interface SearchOutcome {
  hits: SearchHit[];
  /** Plain-language description of what was searched, shown above the results. */
  description: string;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'i', 'me', 'my', 'we', 'our', 'you', 'your', 'it', 'is', 'am', 'are', 'was', 'were', 'be',
  'did', 'do', 'does', 'what', 'when', 'who', 'that', 'this', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'and',
  'or', 'about', 'say', 'said', 'tell', 'told', 'someone', 'something', 'important', 'information', 'recently',
  'capture', 'captured', 'supposed', 'have', 'has', 'had', 'any', 'anything', 'some', 'learn', 'learned',
]);

const PENDING_INTENT = /\b(supposed to|to do|todo|pending|remind|reminders?|should do|need to do|have to do)\b/;

interface Window {
  from: number;
  to: number;
  label: string;
}

function startOfDay(now: Date, offsetDays: number): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays).getTime();
}

function detectWindow(query: string, now: Date): Window | null {
  if (/\byesterday\b/.test(query)) {
    return { from: startOfDay(now, -1), to: startOfDay(now, 0), label: 'from yesterday' };
  }
  if (/\btoday\b/.test(query)) {
    return { from: startOfDay(now, 0), to: startOfDay(now, 1), label: 'from today' };
  }
  if (/\b(recent|recently|last week)\b/.test(query)) {
    return { from: startOfDay(now, -7), to: now.getTime() + 1, label: 'from the last 7 days' };
  }
  return null;
}

/**
 * Searches stored memories only. Nothing is generated: a hit is always a memory the user saved.
 * Matching is keyword based, optionally limited by a date word or by pending-action intent.
 */
export function searchMemories(rawQuery: string, state: MemoryState, now: Date): SearchOutcome {
  const query = rawQuery.trim().toLowerCase();
  if (query.length === 0) {
    return { hits: [], description: 'Ask about something you captured, for example "clothes" or "yesterday".' };
  }

  const window = detectWindow(query, now);
  const pendingIntent = PENDING_INTENT.test(query);
  const tokens = query
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token) && token !== 'yesterday' && token !== 'today');

  const hits: SearchHit[] = [];
  for (const memory of state.memories) {
    const createdMs = Date.parse(memory.createdAt);
    if (window && (createdMs < window.from || createdMs >= window.to)) continue;

    const action = state.actions.find((item) => item.id === memory.actionId) ?? null;
    const haystack = [memory.text, memory.category, memory.entities.join(' '), action?.title ?? '']
      .join(' ')
      .toLowerCase();
    const keywordScore = tokens.filter((token) => haystack.includes(token)).length;

    if (pendingIntent) {
      if (action === null || action.status !== 'pending') continue;
      hits.push({ memory, action, score: keywordScore + 1 });
      continue;
    }

    if (tokens.length === 0) {
      if (window) hits.push({ memory, action, score: 1 });
      continue;
    }

    if (keywordScore > 0) hits.push({ memory, action, score: keywordScore });
  }

  hits.sort((a, b) => b.score - a.score || Date.parse(b.memory.createdAt) - Date.parse(a.memory.createdAt));

  if (pendingIntent) {
    return { hits, description: 'Pending actions from your stored memories.' };
  }
  if (hits.length === 0 && tokens.length === 0 && !window) {
    return {
      hits,
      description: 'Try a keyword from something you captured, such as a name, topic or "clothes".',
    };
  }
  const subject = tokens.length > 0 ? `Stored memories matching "${tokens.join(' ')}"` : 'Stored memories';
  return { hits, description: window ? `${subject} ${window.label}` : subject };
}
