import { getDayAlmanac, type VietnameseLunarDate } from "@/lib/lunar-calendar";

interface DayAlmanacProps {
  date: Date;
  lunarDate: VietnameseLunarDate;
}

/** Can Chi names of a day, with its solar term and moon phase. */
export function DayAlmanac({ date, lunarDate }: DayAlmanacProps) {
  const canChi = [
    ["Ngày", lunarDate.zodiacDay],
    ["Tháng", lunarDate.zodiacMonth],
    ["Năm", lunarDate.zodiacYear],
  ] as const;
  const details = [
    ["Tiết khí", getDayAlmanac(date).solarTerm],
    ["Pha trăng", lunarDate.lunarPhase],
  ] as const;

  return (
    <div className="space-y-3 text-sm">
      <dl className="bg-muted/50 grid grid-cols-3 divide-x rounded-lg py-3 text-center">
        {canChi.map(([label, value]) => (
          <div key={label} className="px-1">
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="mt-0.5 font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
        {details.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The six auspicious hours of a day, one cell each. */
export function AuspiciousHours({ date }: { date: Date }) {
  return (
    <section className="space-y-2">
      <h4 className="text-sm font-medium">Giờ hoàng đạo</h4>
      <ul className="grid grid-cols-3 gap-2 text-center text-sm">
        {getDayAlmanac(date).auspiciousHours.map(({ chi, range }) => (
          <li key={chi} className="rounded-md border py-2">
            <span className="block font-medium">{chi}</span>
            <span className="text-muted-foreground block text-xs tabular-nums">
              {range}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
