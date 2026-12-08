// Time helpers used by both the API and the browser, so "which day is this?" has one answer.
// Dates without a time are plain "YYYY-MM-DD" strings: calendar math on them needs no time zone.

// ---------- durations ----------

/**
 * Minutes from what people type: "2h", "1h 30m", "90m", "1:30", "1.5", "1,5", ".5".
 * A bare number means hours. Returns null for anything else.
 */
export function parseDuration(input: string): number | null {
  const text = input.trim().toLowerCase().replace(',', '.');
  const clock = /^(\d+):([0-5]\d)$/.exec(text);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  if (/^(\d+(\.\d+)?|\.\d+)$/.test(text)) return Math.round(Number(text) * 60);
  const units = /^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+)\s*m)?$/.exec(text);
  if (units && (units[1] || units[2])) {
    return Math.round(Number(units[1] ?? 0) * 60) + Number(units[2] ?? 0);
  }
  return null;
}

/** 90 → "1:30" */
export function formatDuration(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

/** 3725 → "1:02:05", for a running timer. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

// ---------- calendar dates ----------

/** "2026-12-08" + 7 → "2026-12-15". */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The first day of the week that contains `date`. weekStart: 1 = Monday ... 7 = Sunday. */
export function startOfWeek(date: string, weekStart: number): string {
  const isoDay = new Date(`${date}T00:00:00Z`).getUTCDay() || 7; // getUTCDay: Sunday = 0
  return addDays(date, -((isoDay - weekStart + 7) % 7));
}

// ---------- time zones ----------

/** True for zone names the runtime knows, like "Europe/Belgrade" or "UTC". */
export function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
}

function zonedParts(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23', // midnight is 00, never 24
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
    second: get('second'),
  };
}

/** The calendar day an instant falls on in `timeZone`: "2026-12-08". */
export function localDate(instant: Date, timeZone: string): string {
  return zonedParts(instant, timeZone).date;
}

/** The wall-clock time of an instant in `timeZone`: "09:30". */
export function localTime(instant: Date, timeZone: string): string {
  return zonedParts(instant, timeZone).time;
}

/** How many milliseconds `timeZone` is ahead of UTC at that instant (+3600000 for CET). */
function offsetAt(instant: number, timeZone: string): number {
  const p = zonedParts(new Date(instant), timeZone);
  const wallClock = Date.parse(`${p.date}T${p.time}:${p.second}Z`);
  return wallClock - Math.floor(instant / 1000) * 1000;
}

/**
 * The instant when the clock in `timeZone` shows `date` `time`.
 * The offset is looked up twice because it can change in between (daylight saving time).
 */
export function zonedTime(date: string, time: string, timeZone: string): Date {
  const asIfUtc = Date.parse(`${date}T${time}:00Z`);
  const guess = asIfUtc - offsetAt(asIfUtc, timeZone);
  return new Date(asIfUtc - offsetAt(guess, timeZone));
}
