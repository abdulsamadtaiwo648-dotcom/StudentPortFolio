import type { Category, Interpretation } from './types';

/**
 * Offline instruction understanding.
 *
 * Works entirely on the device, so capture and reminders do not depend on a network.
 * It only returns a due time when the wording states one. Missing times are reported
 * as `needsTime`, never guessed. Every result is shown to the user for confirmation.
 */

const SINGLE_NUMBER_WORDS =
  'a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen';
const COMPOUND_NUMBER_WORDS =
  '(?:twenty|thirty|forty|fifty|sixty|ninety)(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine))?';
const NUMBER = `(?:\\d{1,3}|${COMPOUND_NUMBER_WORDS}|${SINGLE_NUMBER_WORDS})`;

const WORD_VALUES: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  ninety: 90,
};

/** Parses "5", "five", "twenty-five" or "twenty five". Returns null if unrecognised. */
export function parseNumber(token: string): number | null {
  const cleaned = token.trim().toLowerCase();
  if (/^\d{1,3}$/.test(cleaned)) return Number.parseInt(cleaned, 10);
  const parts = cleaned.split(/[\s-]+/);
  if (parts.length === 1) return WORD_VALUES[parts[0]] ?? null;
  if (parts.length === 2) {
    const tens = WORD_VALUES[parts[0]];
    const ones = WORD_VALUES[parts[1]];
    if (tens !== undefined && ones !== undefined && tens >= 20 && ones < 10) return tens + ones;
  }
  return null;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

const UNIT_PATTERN = '(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?)';
const RELATIVE_RE = new RegExp(
  `\\b(?:in|after|within)\\s+(?:(half)\\s+an?\\s+hour|(${NUMBER})(\\s+and\\s+a\\s+half)?\\s+${UNIT_PATTERN})\\b`,
  'i',
);
const CLOCK_AMPM_RE = /\b(?:at\s+)?(\d{1,2})(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/i;
const CLOCK_24H_RE = /\bat\s+([01]?\d|2[0-3]):([0-5]\d)\b/i;
const CLOCK_WORD_RE = /\b(?:at\s+)?(noon|midnight)\b/i;
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY_RE = new RegExp(
  `\\b(tomorrow|today|tonight|this (?:morning|afternoon|evening)|(?:on\\s+)?(?:next\\s+)?(${WEEKDAYS.join('|')}))\\b`,
  'i',
);
const VAGUE_TIME_RE = /\b(morning|afternoon|evening|tonight|later|soon|lunchtime|night)\b/i;

const CUE_RE =
  /\b(remind me(?: to| about| that)?|reminder to|don'?t forget(?: to)?|do not forget(?: to)?|remember to|make sure (?:i|to)|i need to|i have to|i must|i should|i'?ve got to|i have got to)\s*/i;

const CATEGORY_RULES: readonly { category: Category; pattern: RegExp }[] = [
  {
    category: 'Health',
    pattern: /\b(medicine|medication|pills?|tablets?|doctor|clinic|hospital|appointment|dose|vitamins?)\b/i,
  },
  {
    category: 'Work',
    pattern: /\b(meeting|zoom|email|emails|report|deadline|client|project|office|submit|presentation|invoice|boss|colleague|team)\b/i,
  },
  {
    category: 'Shopping',
    pattern: /\b(buy|groceries|grocery|shopping|shop|order|market|pick up)\b/i,
  },
  {
    category: 'Household',
    pattern:
      /\b(clothes|laundry|cook|cooking|dishes|kitchen|clean|cleaning|bins?|trash|rubbish|sweep|iron|stove|oven|kettle|bathroom|dinner|lunch|breakfast|plants?|garbage|water the)\b/i,
  },
];

/** Words that mean a hazard is involved. The app reminds; it never supervises. */
const HAZARD_RE =
  /\b(cook|cooking|stove|oven|hob|cooker|gas|kettle|iron|boil|boiling|fry|frying|fire|candle|knife|knives|heater|bath|bathtub|child|children|baby|toddler|pot|pan|hot)\b/i;

const HAZARD_NOTE =
  'Safety: MEMORA can remind you, but it cannot supervise cooking or other hazards. Keep direct supervision of anything that can burn, scald or injure.';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface Match {
  text: string;
}

interface RelativeMatch extends Match {
  kind: 'duration';
  milliseconds: number | null;
  calendarDays: number | null;
}

function findRelative(input: string): RelativeMatch | null {
  const match = RELATIVE_RE.exec(input);
  if (!match) return null;
  const text = match[0];
  if (match[1]) {
    return { text, kind: 'duration', milliseconds: 30 * MINUTE_MS, calendarDays: null };
  }
  const amount = parseNumber(match[2] ?? '');
  const unit = (match[4] ?? '').toLowerCase();
  if (amount === null || amount <= 0) return null;
  const andAHalf = Boolean(match[3]);
  const quantity = andAHalf ? amount + 0.5 : amount;

  if (/^(seconds?|secs?)$/.test(unit)) {
    return { text, kind: 'duration', milliseconds: quantity * 1000, calendarDays: null };
  }
  if (/^(minutes?|mins?)$/.test(unit)) {
    return { text, kind: 'duration', milliseconds: quantity * MINUTE_MS, calendarDays: null };
  }
  if (/^(hours?|hrs?)$/.test(unit)) {
    return { text, kind: 'duration', milliseconds: quantity * HOUR_MS, calendarDays: null };
  }
  if (/^days?$/.test(unit) && !andAHalf) {
    return { text, kind: 'duration', milliseconds: null, calendarDays: quantity };
  }
  if (/^weeks?$/.test(unit) && !andAHalf) {
    return { text, kind: 'duration', milliseconds: null, calendarDays: quantity * 7 };
  }
  return null;
}

interface ClockMatch extends Match {
  hour: number;
  minute: number;
}

function findClock(input: string): ClockMatch | null {
  const ampm = CLOCK_AMPM_RE.exec(input);
  if (ampm) {
    const rawHour = Number.parseInt(ampm[1], 10);
    if (rawHour < 1 || rawHour > 12) return null;
    const minute = ampm[2] ? Number.parseInt(ampm[2], 10) : 0;
    const isPm = ampm[3].toLowerCase().startsWith('p');
    let hour = rawHour % 12;
    if (isPm) hour += 12;
    return { text: ampm[0], hour, minute };
  }
  const h24 = CLOCK_24H_RE.exec(input);
  if (h24) {
    return { text: h24[0], hour: Number.parseInt(h24[1], 10), minute: Number.parseInt(h24[2], 10) };
  }
  const word = CLOCK_WORD_RE.exec(input);
  if (word) {
    return { text: word[0], hour: word[1].toLowerCase() === 'noon' ? 12 : 0, minute: 0 };
  }
  return null;
}

type DayMatch =
  | (Match & { kind: 'offset'; days: number })
  | (Match & { kind: 'weekday'; weekday: number });

function findDay(input: string): DayMatch | null {
  const match = DAY_RE.exec(input);
  if (!match) return null;
  const word = match[1].toLowerCase();
  if (word === 'tomorrow') return { text: match[0], kind: 'offset', days: 1 };
  if (word === 'today' || word === 'tonight' || word.startsWith('this ')) {
    return { text: match[0], kind: 'offset', days: 0 };
  }
  const weekday = WEEKDAYS.indexOf(match[2].toLowerCase());
  return { text: match[0], kind: 'weekday', weekday };
}

interface TimeResolution {
  dueAt: Date | null;
  timeText: string | null;
  needsTime: boolean;
  /** Phrases to strip from the action wording. */
  strip: string[];
  notes: string[];
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function resolveTime(clause: string, now: Date): TimeResolution {
  const relative = findRelative(clause);
  if (relative) {
    const dueAt = new Date(now.getTime());
    if (relative.milliseconds !== null) {
      dueAt.setTime(now.getTime() + relative.milliseconds);
    } else if (relative.calendarDays !== null) {
      dueAt.setDate(dueAt.getDate() + relative.calendarDays);
    }
    return { dueAt, timeText: relative.text.trim(), needsTime: false, strip: [relative.text], notes: [] };
  }

  const clock = findClock(clause);
  const day = findDay(clause);
  const strip: string[] = [];
  if (day) strip.push(day.text);
  if (clock) strip.push(clock.text);

  if (clock) {
    const notes: string[] = [];
    const base = startOfLocalDay(now);
    let dayOffset = 0;
    if (day?.kind === 'offset') {
      dayOffset = day.days;
    } else if (day?.kind === 'weekday') {
      dayOffset = (day.weekday - now.getDay() + 7) % 7;
    }
    const dueAt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, clock.hour, clock.minute);
    if (!day && dueAt.getTime() <= now.getTime()) {
      dueAt.setDate(dueAt.getDate() + 1);
      notes.push(`${clock.text.trim()} has already passed today, so I set it for tomorrow. Check the date before saving.`);
    }
    if (day?.kind === 'weekday' && dayOffset === 0 && dueAt.getTime() <= now.getTime()) {
      dueAt.setDate(dueAt.getDate() + 7);
      notes.push(`That ${day.text.trim()} time has passed, so I set it for next week.`);
    } else if (day && dueAt.getTime() <= now.getTime()) {
      notes.push(`${clock.text.trim()} has already passed. Check the time before saving.`);
    }
    const timeText = [day?.text, clock.text].filter(Boolean).join(' ').trim();
    return { dueAt, timeText, needsTime: false, strip, notes };
  }

  if (day) {
    const vagueWithDay = VAGUE_TIME_RE.exec(clause);
    const phrase = vagueWithDay ? `${day.text.trim()} ${vagueWithDay[0]}` : day.text.trim();
    if (vagueWithDay) strip.push(vagueWithDay[0]);
    return {
      dueAt: null,
      timeText: phrase,
      needsTime: true,
      strip,
      notes: [`You mentioned "${phrase}" but no exact time. Choose a time before saving the reminder.`],
    };
  }

  const vague = VAGUE_TIME_RE.exec(clause);
  if (vague) {
    return {
      dueAt: null,
      timeText: vague[0],
      needsTime: true,
      strip: [vague[0]],
      notes: [`You mentioned "${vague[0]}" but no exact time. Choose a time before saving the reminder.`],
    };
  }

  return { dueAt: null, timeText: null, needsTime: false, strip: [], notes: [] };
}

function cleanActionWording(raw: string, strip: string[]): string {
  let wording = raw;
  for (const phrase of strip) {
    wording = wording.replace(new RegExp(escapeRegExp(phrase), 'i'), ' ');
  }
  wording = wording
    .replace(/\s+/g, ' ')
    .replace(/^\s*(to|that|about)\s+/i, '')
    .replace(/\s+(at|on|by|in|for|around|before|after|this|next)\s*$/i, '')
    .replace(/\s+(and|then)\s*$/i, '')
    .replace(/[\s,;:.!?]+$/, '')
    .trim();
  if (wording.length === 0) return '';
  return wording.charAt(0).toUpperCase() + wording.slice(1);
}

function chooseCategory(text: string): Category {
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(text)) return rule.category;
  }
  return 'Personal action';
}

function collectEntities(text: string, timeText: string | null): string[] {
  const entities = new Set<string>();
  if (timeText) entities.add(timeText);
  for (const rule of CATEGORY_RULES) {
    const match = rule.pattern.exec(text);
    if (match) entities.add(match[0].toLowerCase());
  }
  return [...entities];
}

/** Splits text into sentence-like clauses without relying on lookbehind. */
function splitClauses(text: string): string[] {
  return text
    .split(/[.!?;]+\s+|\n+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function interpretInstruction(originalText: string, now: Date = new Date()): Interpretation {
  const text = originalText.replace(/\s+/g, ' ').trim();
  const clauses = splitClauses(text.length > 0 ? text : ' ');
  const reminderClause = clauses.find((clause) => CUE_RE.test(clause));

  if (!reminderClause) {
    return {
      originalText: text,
      isReminder: false,
      action: '',
      category: 'Note',
      dueAt: null,
      timeText: null,
      needsTime: false,
      hazard: HAZARD_RE.test(text),
      entities: collectEntities(text, null),
      notes: HAZARD_RE.test(text) ? [HAZARD_NOTE] : [],
    };
  }

  const cue = CUE_RE.exec(reminderClause);
  const afterCue = cue ? reminderClause.slice(cue.index + cue[0].length) : reminderClause;
  const time = resolveTime(reminderClause, now);
  const action = cleanActionWording(afterCue, time.strip);
  const hazard = HAZARD_RE.test(action) || HAZARD_RE.test(text);

  const notes = [...time.notes];
  if (action.length === 0) {
    notes.push('I could not find the action wording. Please edit it before saving.');
  }
  if (hazard) {
    notes.push(HAZARD_NOTE);
  }

  return {
    originalText: text,
    isReminder: true,
    action,
    category: chooseCategory(action.length > 0 ? action : text),
    dueAt: time.dueAt ? time.dueAt.toISOString() : null,
    timeText: time.timeText,
    needsTime: time.needsTime || (time.dueAt === null && action.length > 0),
    hazard,
    entities: collectEntities(text, time.timeText),
    notes,
  };
}
