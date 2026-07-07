import { isWeeklyDueNow, wednesdayDueAt, weekStart, addHours } from './dates';

const TZ = 'Asia/Kolkata';

describe('weekly reverification date logic (AUTH-003..005)', () => {
  it('computes Wednesday 00:00 IST as the weekly due moment', () => {
    // Tuesday 2026-07-07 in IST.
    const tueMorning = new Date('2026-07-07T04:30:00+05:30');
    const due = wednesdayDueAt(tueMorning, TZ);
    // Expect Wednesday 2026-07-08 00:00 IST == 2026-07-07T18:30:00Z
    expect(due.toISOString()).toBe('2026-07-07T18:30:00.000Z');
  });

  it('is NOT due before Wednesday', () => {
    const tue = new Date('2026-07-07T10:00:00+05:30');
    expect(isWeeklyDueNow(tue, TZ)).toBe(false);
  });

  it('IS due on Wednesday after 00:00', () => {
    const wed = new Date('2026-07-08T09:00:00+05:30');
    expect(isWeeklyDueNow(wed, TZ)).toBe(true);
  });

  it('remains due on the next open after a missed Wednesday (Thursday)', () => {
    const thu = new Date('2026-07-09T09:00:00+05:30');
    expect(isWeeklyDueNow(thu, TZ)).toBe(true);
    // due moment is still that week's Wednesday
    expect(wednesdayDueAt(thu, TZ).toISOString()).toBe('2026-07-07T18:30:00.000Z');
  });

  it('week starts Monday 00:00 local', () => {
    const wed = new Date('2026-07-08T09:00:00+05:30');
    const start = weekStart(wed, TZ);
    // Monday 2026-07-06 00:00 IST == 2026-07-05T18:30:00Z
    expect(start.toISOString()).toBe('2026-07-05T18:30:00.000Z');
  });

  it('a new week resets the due window (next Wednesday)', () => {
    const nextTue = new Date('2026-07-14T10:00:00+05:30');
    expect(wednesdayDueAt(nextTue, TZ).toISOString()).toBe('2026-07-14T18:30:00.000Z');
    expect(isWeeklyDueNow(nextTue, TZ)).toBe(false);
  });

  it('addHours adds correctly', () => {
    const base = new Date('2026-07-07T00:00:00.000Z');
    expect(addHours(base, 24).toISOString()).toBe('2026-07-08T00:00:00.000Z');
  });
});
