import {
  gregorianToLunar,
  lunarToGregorian,
  getLunarMonthLength,
} from "@/lib/lunar-calendar";

/**
 * The single place that decides on which day a saved lunar event happens.
 * Reminders, lists, calendars and exports must all go through here.
 */

export interface LunarEventDate {
  lunarYear: number;
  lunarMonth: number;
  lunarDay: number;
  isLeapMonth: boolean;
  isRecurring: boolean;
}

export interface Occurrence {
  /** Local midnight of the day the event falls on. */
  date: Date;
  lunarYear: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Whole calendar days from one date to another, ignoring the time of day. */
export function daysBetween(from: Date, to: Date): number {
  return Math.round(
    (startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS,
  );
}

/**
 * Day of the event in a given lunar year.
 *
 * - An event saved in a leap month is kept in the regular month of the same
 *   number in other years, since most years do not repeat that month.
 * - Day 30 moves to day 29 in years when the month has only 29 days.
 */
export function occurrenceInLunarYear(
  event: LunarEventDate,
  lunarYear: number,
): Date | null {
  const isLeapMonth = event.isLeapMonth && lunarYear === event.lunarYear;
  try {
    const day = Math.min(
      event.lunarDay,
      getLunarMonthLength(lunarYear, event.lunarMonth, isLeapMonth),
    );
    return lunarToGregorian(lunarYear, event.lunarMonth, day, isLeapMonth);
  } catch {
    return null;
  }
}

/** Every occurrence between two days, both included. */
export function occurrencesBetween(
  event: LunarEventDate,
  from: Date,
  to: Date,
): Occurrence[] {
  const start = startOfDay(from);
  const end = startOfDay(to);

  const years: number[] = [];
  if (event.isRecurring) {
    // Late lunar months fall in the following Gregorian year.
    const last = gregorianToLunar(end).year;
    for (let y = gregorianToLunar(start).year; y <= last; y++) years.push(y);
  } else {
    years.push(event.lunarYear);
  }

  return years.flatMap((lunarYear) => {
    const date = occurrenceInLunarYear(event, lunarYear);
    return date && date >= start && date <= end ? [{ date, lunarYear }] : [];
  });
}

/** First occurrence on or after a day, or null when a one-off event has passed. */
export function nextOccurrence(
  event: LunarEventDate,
  from: Date,
): Occurrence | null {
  const horizon = event.isRecurring
    ? new Date(from.getFullYear() + 2, from.getMonth(), from.getDate())
    : new Date(9999, 0, 1);
  return occurrencesBetween(event, from, horizon)[0] ?? null;
}

/** Today's calendar date in Vietnam, as local midnight, whatever the host zone. */
export function vietnamToday(now: Date = new Date()): Date {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  })
    .format(now)
    .split("-")
    .map(Number);
  return new Date(year!, month! - 1, day);
}

/**
 * Encode a calendar day for the client. The server runs in UTC, so sending
 * local midnight would show the previous day west of UTC; noon UTC reads as the
 * same day from UTC-12 to UTC+11.
 */
export function toWireDate(date: Date): Date {
  return new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12),
  );
}

/**
 * Decode a day range sent by the client (its local midnights) into the calendar
 * days it covers, using the same noon-UTC convention as `toWireDate`.
 */
export function fromWireRange(
  start: Date,
  end: Date,
): { from: Date; to: Date } | null {
  const HALF = DAY_MS / 2;
  // First and last noon-UTC instants inside [start, end].
  const first = Math.ceil((start.getTime() - HALF) / DAY_MS);
  const last = Math.floor((end.getTime() - HALF) / DAY_MS);
  if (first > last) return null;
  const toLocalDay = (days: number) => {
    const utc = new Date(days * DAY_MS);
    return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
  };
  return { from: toLocalDay(first), to: toLocalDay(last) };
}

/** Stable key for comparing calendar days in the viewer's own time zone. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}
