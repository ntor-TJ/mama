/**
 * Date helpers for weekly Wednesday re-verification (FRD RA-007, AUTH-003..005).
 * All computation is done server-side in the configured region timezone so the
 * client clock cannot influence the due date.
 *
 * We compute the "week" as the ISO-style window starting Monday 00:00 local, and
 * the weekly due moment as Wednesday 00:00 local of that week. If a rider does
 * not open the app on Wednesday, the due flag stays active on the next open
 * because dueAt is in the past and there is no completion row for that week.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Get the Y/M/D parts of `date` as seen in `timeZone`. */
function partsInTz(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hour12: false,
  });
  const map: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) map[p.type] = p.value;
  const weekdayIndex = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(map.weekday);
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
    weekday: weekdayIndex, // 0=Sun .. 3=Wed
  };
}

/** Midnight (local to tz) of the given calendar date, as a UTC Date. */
function localMidnightUtc(year: number, month: number, day: number, timeZone: string): Date {
  // Start from a guess at UTC midnight, then correct by the tz offset at that instant.
  const guess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
  const p = partsInTz(guess, timeZone);
  // offset (minutes) between the tz-local wall clock of `guess` and true UTC midnight
  const localAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const offsetMs = localAsUtc - guess.getTime();
  return new Date(guess.getTime() - offsetMs);
}

/** Monday 00:00 (local tz) of the week containing `now`, returned as UTC Date. */
export function weekStart(now: Date, timeZone: string): Date {
  const p = partsInTz(now, timeZone);
  const midnight = localMidnightUtc(p.year, p.month, p.day, timeZone);
  // days since Monday (Mon=0 .. Sun=6)
  const daysSinceMonday = (p.weekday + 6) % 7;
  return new Date(midnight.getTime() - daysSinceMonday * DAY_MS);
}

/** Wednesday 00:00 (local tz) of the week containing `now` — the weekly due moment. */
export function wednesdayDueAt(now: Date, timeZone: string): Date {
  return new Date(weekStart(now, timeZone).getTime() + 2 * DAY_MS);
}

/** True if `now` is on or after this week's Wednesday due moment. */
export function isWeeklyDueNow(now: Date, timeZone: string): boolean {
  return now.getTime() >= wednesdayDueAt(now, timeZone).getTime();
}

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}
