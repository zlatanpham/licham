import { describe, it, expect } from "vitest";
import {
  gregorianToLunar,
  lunarToGregorian,
  getCurrentLunarDate,
  getLunarPhase,
  isImportantLunarDate,
  getNextImportantLunarDate,
  generateCalendarMonth,
  daysUntil,
  formatLunarDate,
  getEventsInRange,
  isSameLunarDate,
  getZodiacAnimal,
  isValidLunarDate,
  getLunarMonthLength,
  getLeapMonth,
  getDayAlmanac,
  type LunarDate,
  type LunarCalendarEvent,
} from "./lunar-calendar";

const vnDate = (y: number, m: number, d: number) => {
  const lunar = gregorianToLunar(new Date(y, m - 1, d));
  return `${lunar.day}/${lunar.month}${lunar.isLeapMonth ? "n" : ""}/${lunar.year}`;
};

describe("Vietnamese calendar (UTC+7)", () => {
  it.each([
    // Years marked * differ from the Chinese calendar
    [1968, 1, 29], // *
    [1985, 1, 21], // *
    [2007, 2, 17], // *
    [2025, 1, 29],
    [2026, 2, 17],
    [2027, 2, 6],
    [2030, 2, 2], // *
  ])("puts Tết %i on the right day", (y, m, d) => {
    expect(vnDate(y, m, d)).toBe(`1/1/${y}`);
  });

  it("knows leap months", () => {
    expect([2023, 2025, 2026, 2028, 2033].map(getLeapMonth)).toEqual([
      2,
      6,
      null,
      5,
      11,
    ]);
    expect(vnDate(2025, 7, 25)).toBe("1/6n/2025");
  });

  it("converts every day of 1950-2060 back to itself", () => {
    const wrong: string[] = [];
    for (
      let day = new Date(1950, 0, 1);
      day.getFullYear() <= 2060;
      day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)
    ) {
      const l = gregorianToLunar(day);
      const back = lunarToGregorian(l.year, l.month, l.day, l.isLeapMonth);
      if (back.getTime() !== day.getTime()) wrong.push(day.toDateString());
    }
    expect(wrong).toEqual([]);
  });

  it("gives Can Chi, solar term and auspicious hours", () => {
    const tet2024 = new Date(2024, 1, 10);
    expect(gregorianToLunar(tet2024)).toMatchObject({
      zodiacYear: "Giáp Thìn",
      zodiacMonth: "Bính Dần",
      zodiacDay: "Giáp Thìn",
    });
    expect(getDayAlmanac(tet2024).solarTerm).toBe("Lập xuân");
    // Giáp Thìn is a Thìn day: Dần, Thìn, Tỵ, Thân, Dậu, Hợi
    expect(getDayAlmanac(tet2024).auspiciousHours).toEqual([
      { chi: "Dần", range: "3h–5h" },
      { chi: "Thìn", range: "7h–9h" },
      { chi: "Tỵ", range: "9h–11h" },
      { chi: "Thân", range: "15h–17h" },
      { chi: "Dậu", range: "17h–19h" },
      { chi: "Hợi", range: "21h–23h" },
    ]);
    expect(getDayAlmanac(new Date(2026, 11, 22)).solarTerm).toBe("Đông chí");
  });
});

describe("Lunar Calendar Utilities", () => {
  describe("gregorianToLunar", () => {
    it("should convert Gregorian date to lunar date", () => {
      // Test with a known date
      const gregorianDate = new Date(2025, 0, 1); // January 1, 2025
      const lunarDate = gregorianToLunar(gregorianDate);

      expect(lunarDate).toHaveProperty("year");
      expect(lunarDate).toHaveProperty("month");
      expect(lunarDate).toHaveProperty("day");
      expect(lunarDate).toHaveProperty("monthName");
      expect(lunarDate).toHaveProperty("dayName");
      expect(typeof lunarDate.isLeapMonth).toBe("boolean");
    });
  });

  describe("lunarToGregorian", () => {
    it("should convert lunar date to Gregorian date", () => {
      const gregorianDate = lunarToGregorian(2025, 1, 1);
      expect(gregorianDate).toBeInstanceOf(Date);
    });

    it("should handle leap months", () => {
      // This test might need adjustment based on actual leap month years
      const gregorianDate = lunarToGregorian(2025, 6, 1, true);
      expect(gregorianDate).toBeInstanceOf(Date);
    });
  });

  describe("getCurrentLunarDate", () => {
    it("should return current lunar date", () => {
      const currentLunar = getCurrentLunarDate();
      expect(currentLunar).toHaveProperty("year");
      expect(currentLunar).toHaveProperty("month");
      expect(currentLunar).toHaveProperty("day");
    });
  });

  describe("getLunarPhase", () => {
    it("should return correct phase for new moon", () => {
      expect(getLunarPhase(1)).toBe("Trăng non");
    });

    it("should return correct phase for full moon", () => {
      expect(getLunarPhase(15)).toBe("Trăng tròn");
    });

    it("should return correct phase for dark moon", () => {
      expect(getLunarPhase(30)).toBe("Không trăng");
    });

    it("should return phases for intermediate days", () => {
      expect(getLunarPhase(5)).toBe("Trăng lưỡi liềm đầu tháng");
      expect(getLunarPhase(10)).toBe("Trăng tròn dần");
      expect(getLunarPhase(20)).toBe("Trăng khuyết dần");
      expect(getLunarPhase(25)).toBe("Trăng lưỡi liềm cuối tháng");
    });
  });

  describe("isImportantLunarDate", () => {
    it("should identify important dates", () => {
      expect(isImportantLunarDate(1)).toBe(true);
      expect(isImportantLunarDate(15)).toBe(true);
      expect(isImportantLunarDate(10)).toBe(false);
    });
  });

  describe("getNextImportantLunarDate", () => {
    it("should return both next 1st and 15th dates", () => {
      const nextDates = getNextImportantLunarDate();
      expect(nextDates).toHaveProperty("first");
      expect(nextDates).toHaveProperty("fifteenth");
      expect(nextDates.first).toBeInstanceOf(Date);
      expect(nextDates.fifteenth).toBeInstanceOf(Date);
    });
  });

  describe("generateCalendarMonth", () => {
    it("should generate calendar month with correct structure", () => {
      const calendar = generateCalendarMonth(2025, 0); // January 2025

      expect(calendar).toHaveProperty("year", 2025);
      expect(calendar).toHaveProperty("month", 0);
      expect(Array.isArray(calendar.days)).toBe(true);
      expect(calendar.days.length).toBeGreaterThan(28); // At least 4 weeks

      // Check first day structure
      if (calendar.days.length > 0) {
        const firstDay = calendar.days[0]!;
        expect(firstDay).toHaveProperty("gregorianDate");
        expect(firstDay).toHaveProperty("lunarDate");
        expect(firstDay).toHaveProperty("isToday");
        expect(firstDay).toHaveProperty("isCurrentMonth");
        expect(firstDay).toHaveProperty("isImportant");
        expect(firstDay).toHaveProperty("events");
      }
    });
  });

  describe("daysUntil", () => {
    it("should calculate days until target date", () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      expect(daysUntil(tomorrow)).toBe(1);

      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      expect(daysUntil(nextWeek)).toBe(7);
    });

    it("should return negative for past dates", () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      expect(daysUntil(yesterday)).toBe(-1);
    });
  });

  describe("formatLunarDate", () => {
    it("should format lunar date correctly", () => {
      const lunarDate: LunarDate = {
        year: 2025,
        month: 1,
        day: 1,
        monthName: "正月",
        dayName: "初一",
        isLeapMonth: false,
        lunarPhase: "New Moon (Trăng non)",
        zodiacYear: "甲辰",
        zodiacMonth: "丁丑",
        zodiacDay: "甲子",
        vietnameseAnimal: "Tỵ (Rắn)",
      };

      const formatted = formatLunarDate(lunarDate);
      expect(formatted).toBe("初一 正月 năm 2025");
    });

    it("should format leap month correctly", () => {
      const lunarDate: LunarDate = {
        year: 2025,
        month: 6,
        day: 1,
        monthName: "六月",
        dayName: "初一",
        isLeapMonth: true,
        lunarPhase: "New Moon (Trăng non)",
        zodiacYear: "甲辰",
        zodiacMonth: "丁丑",
        zodiacDay: "甲子",
        vietnameseAnimal: "Tỵ (Rắn)",
      };

      const formatted = formatLunarDate(lunarDate);
      expect(formatted).toBe("初一 六月 nhuận năm 2025");
    });
  });

  describe("getEventsInRange", () => {
    it("should filter events within date range", () => {
      const events: LunarCalendarEvent[] = [
        {
          id: "1",
          title: "Event 1",
          gregorianDate: new Date(2025, 0, 5),
          lunarDate: {} as LunarDate,
          isRecurring: false,
          reminderDays: 3,
          eventType: "personal",
        },
        {
          id: "2",
          title: "Event 2",
          gregorianDate: new Date(2025, 0, 15),
          lunarDate: {} as LunarDate,
          isRecurring: false,
          reminderDays: 3,
          eventType: "personal",
        },
      ];

      const startDate = new Date(2025, 0, 1);
      const endDate = new Date(2025, 0, 10);

      const filteredEvents = getEventsInRange(events, startDate, endDate);
      expect(filteredEvents).toHaveLength(1);
      expect(filteredEvents[0]?.title).toBe("Event 1");
    });
  });

  describe("isSameLunarDate", () => {
    it("should compare lunar dates correctly", () => {
      const date1: LunarDate = {
        year: 2025,
        month: 1,
        day: 1,
        monthName: "正月",
        dayName: "初一",
        isLeapMonth: false,
        lunarPhase: "New Moon (Trăng non)",
        zodiacYear: "甲辰",
        zodiacMonth: "丁丑",
        zodiacDay: "甲子",
        vietnameseAnimal: "Tỵ (Rắn)",
      };

      const date2: LunarDate = { ...date1 };
      const date3: LunarDate = { ...date1, day: 15 };

      expect(isSameLunarDate(date1, date2)).toBe(true);
      expect(isSameLunarDate(date1, date3)).toBe(false);
    });
  });

  describe("getZodiacAnimal", () => {
    it("should return correct zodiac animals", () => {
      expect(getZodiacAnimal(2024)).toBe("Thìn (Rồng)"); // Dragon year
      expect(getZodiacAnimal(2025)).toBe("Tỵ (Rắn)"); // Snake year
      expect(getZodiacAnimal(2026)).toBe("Ngọ (Ngựa)"); // Horse year
    });
  });

  describe("isValidLunarDate", () => {
    it("should validate correct lunar dates", () => {
      expect(isValidLunarDate(2025, 1, 1)).toBe(true);
      expect(isValidLunarDate(2025, 12, 29)).toBe(true); // Changed from 30 to 29
    });

    it("should reject invalid lunar dates", () => {
      expect(isValidLunarDate(2025, 13, 1)).toBe(false); // Invalid month
      expect(isValidLunarDate(2025, 1, 32)).toBe(false); // Invalid day
    });
  });

  describe("getLunarMonthLength", () => {
    it("should return month length", () => {
      const length = getLunarMonthLength(2025, 1);
      expect(length).toBeGreaterThan(28);
      expect(length).toBeLessThan(31);
    });
  });
});
