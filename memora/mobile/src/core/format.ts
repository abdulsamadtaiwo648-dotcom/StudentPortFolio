const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** 12-hour local clock time, for example "9:05 AM". */
export function formatClock(date: Date): string {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHour}:${minutes} ${suffix}`;
}

/** Human label for a due instant in the device's local timezone. */
export function formatDueLabel(dueAt: string | null, now: Date): string {
  if (dueAt === null) return 'No time set';
  const due = new Date(dueAt);
  if (Number.isNaN(due.getTime())) return 'No time set';
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (sameLocalDay(due, now)) return `Today, ${formatClock(due)}`;
  if (sameLocalDay(due, tomorrow)) return `Tomorrow, ${formatClock(due)}`;
  return `${WEEKDAYS[due.getDay()]} ${due.getDate()} ${MONTHS[due.getMonth()]}, ${formatClock(due)}`;
}

/** Short relative age for memories, for example "5 min ago" or "Yesterday". */
export function formatAge(createdAt: string, now: Date): string {
  const created = new Date(createdAt);
  const diffMinutes = Math.round((now.getTime() - created.getTime()) / 60_000);
  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes} min ago`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (sameLocalDay(created, now)) return `Today, ${formatClock(created)}`;
  if (sameLocalDay(created, yesterday)) return `Yesterday, ${formatClock(created)}`;
  return `${WEEKDAYS[created.getDay()]} ${created.getDate()} ${MONTHS[created.getMonth()]}`;
}

/** Converts a local date and 24-hour time into an ISO instant. Returns null when invalid. */
export function localTimeToIso(dayOffset: number, timeText: string, now: Date): string | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(timeText.trim());
  if (!match) return null;
  const hour = Number.parseInt(match[1], 10);
  const minute = Number.parseInt(match[2], 10);
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hour, minute);
  return date.toISOString();
}
