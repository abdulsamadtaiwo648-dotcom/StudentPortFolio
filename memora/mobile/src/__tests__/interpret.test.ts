import { interpretInstruction, parseNumber } from '../core/interpret';

// Wednesday 2026-12-30 10:00 local time.
const NOW = new Date(2026, 11, 30, 10, 0, 0);

describe('parseNumber', () => {
  it.each([
    ['5', 5],
    ['five', 5],
    ['a', 1],
    ['twenty-five', 25],
    ['twenty five', 25],
    ['ninety', 90],
  ])('parses %s', (input, expected) => {
    expect(parseNumber(input)).toBe(expected);
  });

  it('rejects unknown words', () => {
    expect(parseNumber('several')).toBeNull();
  });
});

describe('interpretInstruction', () => {
  it('extracts the brief example: cooking reminder in five minutes', () => {
    const result = interpretInstruction("I'm cooking. Remind me to spread the clothes in five minutes.", NOW);
    expect(result.isReminder).toBe(true);
    expect(result.action).toBe('Spread the clothes');
    expect(result.dueAt).toBe(new Date(NOW.getTime() + 5 * 60_000).toISOString());
    expect(result.timeText).toBe('in five minutes');
    expect(result.needsTime).toBe(false);
    expect(result.category).toBe('Household');
    expect(result.hazard).toBe(true);
    expect(result.notes.some((note) => note.includes('cannot supervise'))).toBe(true);
  });

  it('understands relative hours and half hours', () => {
    expect(interpretInstruction('Remind me to call Ada in 2 hours', NOW).dueAt).toBe(
      new Date(NOW.getTime() + 2 * 3_600_000).toISOString(),
    );
    expect(interpretInstruction('Remind me to rest in half an hour', NOW).dueAt).toBe(
      new Date(NOW.getTime() + 30 * 60_000).toISOString(),
    );
  });

  it('understands tomorrow with an explicit clock time', () => {
    const result = interpretInstruction('Remind me to take my pills tomorrow at 8pm', NOW);
    const expected = new Date(2026, 11, 31, 20, 0, 0).toISOString();
    expect(result.dueAt).toBe(expected);
    expect(result.action).toBe('Take my pills');
    expect(result.category).toBe('Health');
  });

  it('uses today when a clock time is still ahead, and tomorrow when it has passed', () => {
    expect(interpretInstruction('Remind me to submit the report at 3pm', NOW).dueAt).toBe(
      new Date(2026, 11, 30, 15, 0, 0).toISOString(),
    );
    const passed = interpretInstruction('Remind me to stretch at 9am', NOW);
    expect(passed.dueAt).toBe(new Date(2026, 11, 31, 9, 0, 0).toISOString());
    expect(passed.notes.some((note) => note.includes('tomorrow'))).toBe(true);
  });

  it('never invents a time when only a vague part of the day is given', () => {
    const result = interpretInstruction('Remind me to buy bread tomorrow morning', NOW);
    expect(result.isReminder).toBe(true);
    expect(result.dueAt).toBeNull();
    expect(result.needsTime).toBe(true);
    expect(result.action).toBe('Buy bread');
    expect(result.category).toBe('Shopping');
  });

  it('flags a reminder that has no time at all', () => {
    const result = interpretInstruction('Remind me to call the bank', NOW);
    expect(result.dueAt).toBeNull();
    expect(result.needsTime).toBe(true);
    expect(result.action).toBe('Call the bank');
  });

  it('treats ordinary statements as notes, not reminders', () => {
    const result = interpretInstruction('My sister said the Python meeting moved to Friday.', NOW);
    expect(result.isReminder).toBe(false);
    expect(result.action).toBe('');
    expect(result.category).toBe('Note');
    expect(result.dueAt).toBeNull();
  });

  it('does not treat unparseable clock text as a time', () => {
    const result = interpretInstruction('Remind me to phone mum at 25pm', NOW);
    expect(result.dueAt).toBeNull();
    expect(result.needsTime).toBe(true);
  });

  it('keeps the original text exactly as captured (whitespace normalised)', () => {
    const result = interpretInstruction('  Remind me   to   water the plants  ', NOW);
    expect(result.originalText).toBe('Remind me to water the plants');
    expect(result.action).toBe('Water the plants');
  });

  it('produces a UTC ISO string that round-trips to the same instant', () => {
    const result = interpretInstruction('Remind me to leave in 90 minutes', NOW);
    expect(result.dueAt).not.toBeNull();
    expect(new Date(result.dueAt as string).getTime()).toBe(NOW.getTime() + 90 * 60_000);
  });
});
