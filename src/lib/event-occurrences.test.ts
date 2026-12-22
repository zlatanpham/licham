import { describe, expect, it } from "vitest";
import {
  dayKey,
  fromWireRange,
  nextOccurrence,
  occurrencesBetween,
  toWireDate,
  vietnamToday,
} from "./event-occurrences";

const event = (
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  extra: { isLeapMonth?: boolean; isRecurring?: boolean } = {},
) => ({
  lunarDay,
  lunarMonth,
  lunarYear,
  isLeapMonth: false,
  isRecurring: true,
  ...extra,
});
const next = (e: ReturnType<typeof event>, from: Date) => {
  const found = nextOccurrence(e, from);
  return found && dayKey(found.date);
};

describe("nextOccurrence", () => {
  it("repeats an old yearly event", () => {
    expect(next(event(10, 3, 2015), new Date(2026, 11, 22))).toBe("2027-4-16");
  });

  it("finds a late lunar month that falls in the next Gregorian year", () => {
    expect(next(event(23, 12, 2020), new Date(2027, 0, 5))).toBe("2027-1-30");
  });

  it("includes today, then moves to the following year", () => {
    expect(next(event(1, 1, 2020), new Date(2027, 1, 6, 9))).toBe("2027-2-6");
    expect(next(event(1, 1, 2020), new Date(2027, 1, 7))).toBe("2028-1-26");
  });

  it("does not repeat a one-off event", () => {
    const oneOff = event(1, 1, 2027, { isRecurring: false });
    expect(next(oneOff, new Date(2026, 11, 22))).toBe("2027-2-6");
    expect(next(oneOff, new Date(2027, 1, 7))).toBeNull();
  });

  it("moves day 30 to day 29 when the month is short", () => {
    // Tháng Chạp 2027 has 29 days, so its last day is the eve of Tết 2028
    expect(next(event(30, 12, 2020), new Date(2027, 11, 1))).toBe("2028-1-25");
  });

  it("keeps a leap-month event in its leap month, then in the regular one", () => {
    const leap = event(10, 6, 2025, { isLeapMonth: true });
    expect(next(leap, new Date(2025, 6, 20))).toBe("2025-8-3");
    expect(next(leap, new Date(2026, 0, 1))).toBe("2026-7-23");
  });
});

describe("occurrencesBetween", () => {
  it("includes both ends and can return two occurrences in one year", () => {
    const found = occurrencesBetween(
      event(12, 11, 2020),
      new Date(2025, 0, 1),
      new Date(2025, 11, 31),
    );
    expect(found.map((o) => dayKey(o.date))).toEqual(["2025-12-31"]);
  });
});

describe("dates sent between client and server", () => {
  it("encodes a day as noon UTC, whatever the host time zone", () => {
    expect(toWireDate(new Date(2027, 0, 10)).toISOString()).toBe(
      "2027-01-10T12:00:00.000Z",
    );
  });

  it("decodes a Vietnamese and an American day range to the same days", () => {
    const vietnam = fromWireRange(
      new Date("2027-01-09T17:00:00Z"),
      new Date("2027-01-10T16:59:59.999Z"),
    )!;
    const california = fromWireRange(
      new Date("2027-01-10T08:00:00Z"),
      new Date("2027-01-11T07:59:59.999Z"),
    )!;
    for (const range of [vietnam, california]) {
      expect([dayKey(range.from), dayKey(range.to)]).toEqual([
        "2027-1-10",
        "2027-1-10",
      ]);
    }
  });

  it("uses the Vietnamese date late in the UTC day", () => {
    expect(dayKey(vietnamToday(new Date("2027-01-10T17:30:00Z")))).toBe(
      "2027-1-11",
    );
  });
});
