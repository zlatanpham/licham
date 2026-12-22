/**
 * Vietnamese lunisolar calendar, computed for UTC+7.
 *
 * The Chinese calendar uses the same rules at UTC+8, so a new moon that falls
 * between 23:00 and 24:00 Vietnam time starts the month one day later there
 * (Tết 2007 and Tết 2030, for example). Astronomy follows Ho Ngoc Duc's
 * published algorithm: https://www.informatik.uni-leipzig.de/~duc/amlich/
 */

const TIME_ZONE = 7;
const SYNODIC_MONTH = 29.530588853;
const RAD = Math.PI / 180;

export interface LunarYmd {
  year: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
}

interface LunarMonth {
  year: number;
  month: number;
  isLeapMonth: boolean;
  start: number;
  length: number;
}

/** Julian day number of a Gregorian calendar date. */
export function toJulianDay(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000) + 2440588;
}

/** Local-midnight Date for a Julian day number. */
export function fromJulianDay(jd: number): Date {
  const utc = new Date((jd - 2440588) * 86_400_000);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

/** Julian day on which the k-th new moon after 1900-01-01 falls in Vietnam. */
function newMoonDay(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const sin = (degrees: number) => Math.sin(degrees * RAD);

  const mean =
    2415020.75933 +
    29.53058868 * k +
    0.0001178 * T2 -
    0.000000155 * T3 +
    0.00033 * sin(166.56 + 132.87 * T - 0.009173 * T2);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;

  const correction =
    (0.1734 - 0.000393 * T) * sin(M) +
    0.0021 * sin(2 * M) -
    0.4068 * sin(Mpr) +
    0.0161 * sin(2 * Mpr) -
    0.0004 * sin(3 * Mpr) +
    0.0104 * sin(2 * F) -
    0.0051 * sin(M + Mpr) -
    0.0074 * sin(M - Mpr) +
    0.0004 * sin(2 * F + M) -
    0.0004 * sin(2 * F - M) -
    0.0006 * sin(2 * F + Mpr) +
    0.001 * sin(2 * F - Mpr) +
    0.0005 * sin(2 * Mpr + M);

  const deltaT =
    T < -11
      ? 0.001 +
        0.000839 * T +
        0.0002261 * T2 -
        0.00000845 * T3 -
        0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;

  return Math.floor(mean + correction - deltaT + 0.5 + TIME_ZONE / 24);
}

/** Sun's ecliptic longitude in degrees at 00:00 Vietnam time of a Julian day. */
function sunLongitude(jd: number): number {
  const T = (jd - 0.5 - TIME_ZONE / 24 - 2451545) / 36525;
  const T2 = T * T;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  const longitude =
    L0 +
    (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(M * RAD) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M * RAD) +
    0.00029 * Math.sin(3 * M * RAD);
  return ((longitude % 360) + 360) % 360;
}

/** Index (0-11) of the 30° sector the sun is in at the start of the day. */
const majorTerm = (jd: number) => Math.floor(sunLongitude(jd) / 30);

/** New-moon index of the lunar month 11 that contains the winter solstice. */
function month11Index(year: number): number {
  const dec31 = toJulianDay(year, 12, 31);
  const k = Math.floor((dec31 - 2415021) / SYNODIC_MONTH);
  return majorTerm(newMoonDay(k)) >= 9 ? k - 1 : k;
}

const cycleCache = new Map<number, LunarMonth[]>();

/** Lunar months from month 11 of `year - 1` up to, not including, month 11 of `year`. */
function monthsOfCycle(year: number): LunarMonth[] {
  const cached = cycleCache.get(year);
  if (cached) return cached;

  const first = month11Index(year - 1);
  const last = month11Index(year);
  const starts: number[] = [];
  for (let k = first; k <= last; k++) starts.push(newMoonDay(k));

  const count = last - first;
  // With 13 months, the first one containing no major solar term is the leap.
  let leapIndex = -1;
  if (count === 13) {
    for (let i = 1; i < count; i++) {
      if (majorTerm(starts[i]!) === majorTerm(starts[i + 1]!)) {
        leapIndex = i;
        break;
      }
    }
  }

  const months: LunarMonth[] = [];
  for (let i = 0; i < count; i++) {
    const offset = leapIndex !== -1 && i >= leapIndex ? i - 1 : i;
    const month = ((10 + offset) % 12) + 1;
    months.push({
      year: offset < 2 ? year - 1 : year,
      month,
      isLeapMonth: i === leapIndex,
      start: starts[i]!,
      length: starts[i + 1]! - starts[i]!,
    });
  }

  cycleCache.set(year, months);
  return months;
}

/** Vietnamese lunar date of a Gregorian calendar date. */
export function solarToLunar(
  year: number,
  month: number,
  day: number,
): LunarYmd {
  const jd = toJulianDay(year, month, day);
  const next = monthsOfCycle(year + 1);
  const months = jd >= next[0]!.start ? next : monthsOfCycle(year);
  const found = months.find((m) => jd >= m.start && jd < m.start + m.length)!;
  return {
    year: found.year,
    month: found.month,
    day: jd - found.start + 1,
    isLeapMonth: found.isLeapMonth,
  };
}

function findMonth(
  year: number,
  month: number,
  isLeapMonth: boolean,
): LunarMonth | undefined {
  // A leap month 11/12 sits in the same cycle as the month it repeats, while a
  // leap month 10 closes the cycle of its own year.
  return monthsOfCycle(month >= 11 ? year + 1 : year).find(
    (m) =>
      m.year === year && m.month === month && m.isLeapMonth === isLeapMonth,
  );
}

/** Days in a lunar month (29 or 30), or null when the year has no such month. */
export function lunarMonthLength(
  year: number,
  month: number,
  isLeapMonth = false,
): number | null {
  return findMonth(year, month, isLeapMonth)?.length ?? null;
}

/** Local-midnight Date of a lunar date, or null when that date does not exist. */
export function lunarToSolar(
  year: number,
  month: number,
  day: number,
  isLeapMonth = false,
): Date | null {
  const found = findMonth(year, month, isLeapMonth);
  if (!found || !Number.isInteger(day) || day < 1 || day > found.length) {
    return null;
  }
  return fromJulianDay(found.start + day - 1);
}

/** The month repeated in a lunar year, or null when the year has no leap month. */
export function leapMonthOf(year: number): number | null {
  const leap = [...monthsOfCycle(year), ...monthsOfCycle(year + 1)].find(
    (m) => m.year === year && m.isLeapMonth,
  );
  return leap?.month ?? null;
}

const CAN = [
  "Giáp",
  "Ất",
  "Bính",
  "Đinh",
  "Mậu",
  "Kỷ",
  "Canh",
  "Tân",
  "Nhâm",
  "Quý",
];
const CHI = [
  "Tý",
  "Sửu",
  "Dần",
  "Mão",
  "Thìn",
  "Tỵ",
  "Ngọ",
  "Mùi",
  "Thân",
  "Dậu",
  "Tuất",
  "Hợi",
];

export const canChiOfYear = (year: number) =>
  `${CAN[(year + 6) % 10]} ${CHI[(year + 8) % 12]}`;

export const canChiOfMonth = (year: number, month: number) =>
  `${CAN[(year * 12 + month + 3) % 10]} ${CHI[(month + 1) % 12]}`;

export const canChiOfDay = (jd: number) =>
  `${CAN[(jd + 9) % 10]} ${CHI[(jd + 1) % 12]}`;

// Index 0 is 0° of solar longitude; each term spans 15°.
const SOLAR_TERMS = [
  "Xuân phân",
  "Thanh minh",
  "Cốc vũ",
  "Lập hạ",
  "Tiểu mãn",
  "Mang chủng",
  "Hạ chí",
  "Tiểu thử",
  "Đại thử",
  "Lập thu",
  "Xử thử",
  "Bạch lộ",
  "Thu phân",
  "Hàn lộ",
  "Sương giáng",
  "Lập đông",
  "Tiểu tuyết",
  "Đại tuyết",
  "Đông chí",
  "Tiểu hàn",
  "Đại hàn",
  "Lập xuân",
  "Vũ thủy",
  "Kinh trập",
];

/** Solar term (tiết khí) in effect by the end of the day. */
export const solarTermOf = (jd: number) =>
  SOLAR_TERMS[Math.floor(sunLongitude(jd + 1) / 15)]!;

// One row per pair of day branches (Tý/Ngọ, Sửu/Mùi, ...); 1 marks a good hour.
const AUSPICIOUS_HOURS = [
  "110100101100",
  "001101001011",
  "110011010010",
  "101100110100",
  "001011001101",
  "010010110011",
];

export interface AuspiciousHour {
  /** Name of the two-hour period, e.g. "Tý". */
  chi: string;
  /** Clock time it covers, e.g. "23h–1h". */
  range: string;
}

/** The day's six auspicious hours (giờ hoàng đạo), in clock order from Tý. */
export function auspiciousHoursOf(jd: number): AuspiciousHour[] {
  const pattern = AUSPICIOUS_HOURS[((jd + 1) % 12) % 6]!;
  return CHI.flatMap((chi, i) =>
    pattern[i] === "1"
      ? [{ chi, range: `${(i * 2 + 23) % 24}h–${(i * 2 + 1) % 24}h` }]
      : [],
  );
}
