"use client";

import { useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { Calendar, Flower2, Moon, Star, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateDetailDialog } from "@/components/lunar/date-detail-dialog";
import { toWireDate } from "@/lib/event-occurrences";
import {
  daysUntilVietnam,
  getNextImportantVietnameseLunarDate,
  gregorianToLunar,
} from "@/lib/lunar-calendar";
import { cn } from "@/lib/utils";
import {
  formatDaysUntil,
  formatVietnameseDate,
  getEventTitle,
  vietnameseText,
} from "@/lib/vietnamese-localization";
import { api } from "@/trpc/react";

const TONES = {
  own: { icon: "bg-blue-100 text-blue-600", pill: "bg-blue-50 text-blue-700" },
  shared: {
    icon: "bg-purple-100 text-purple-600",
    pill: "bg-purple-50 text-purple-700",
  },
  lunar: {
    icon: "bg-amber-100 text-amber-600",
    pill: "bg-amber-50 text-amber-700",
  },
};

export function UpcomingImportantDates() {
  const { data: session } = useSession();
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const lunarDays = useMemo(() => {
    const next = getNextImportantVietnameseLunarDate();
    return [
      { name: vietnameseText.mong1, date: next.mong1, info: next.mong1Info },
      { name: vietnameseText.ram, date: next.ram, info: next.ramInfo },
    ].sort((a, b) => a.date.getTime() - b.date.getTime());
  }, []);

  const { data: upcomingEvents } = api.lunarEvents.getUpcoming.useQuery(
    {
      days: 30,
    },
    {
      enabled: !!session?.user,
    },
  );
  const thirtyDaysFromNow = useMemo(() => {
    // Start of today, so that today's events are included
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const future = new Date(now);
    future.setDate(future.getDate() + 30);
    return { start: now, end: future };
  }, []);

  const { data: upcomingSharedEvents } =
    api.eventSharing.getSharedEvents.useQuery(
      {
        startDate: thirtyDaysFromNow.start,
        endDate: thirtyDaysFromNow.end,
      },
      {
        enabled: !!session?.user,
      },
    );

  // Combine personal and shared events, sorted by date
  const allUpcomingEvents = useMemo(() => {
    const personal = (upcomingEvents || []).map((event) => ({
      ...event,
      isShared: false as const,
      sharedByName: null as string | null,
    }));

    const shared = (upcomingSharedEvents || [])
      .filter((event) => event.gregorianDate !== null)
      .map((event) => ({
        ...event,
        gregorianDate: event.gregorianDate!,
        isShared: true as const,
        sharedByName: event.sharedBy.name || event.sharedBy.email || null,
      }));

    return [...personal, ...shared].sort((a, b) => {
      const dateA = a.gregorianDate ? new Date(a.gregorianDate).getTime() : 0;
      const dateB = b.gregorianDate ? new Date(b.gregorianDate).getTime() : 0;
      return dateA - dateB;
    });
  }, [upcomingEvents, upcomingSharedEvents]);

  const openDay = (date: Date) => {
    setSelectedDate(
      new Date(date.getFullYear(), date.getMonth(), date.getDate()),
    );
    setIsDialogOpen(true);
  };

  return (
    <Card>
      <CardHeader className="px-4 sm:px-6">
        <CardTitle>{vietnameseText.nextImportantDates}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 px-4 sm:px-6">
        {allUpcomingEvents.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-muted-foreground text-sm font-medium">
              Sự kiện sắp tới
            </h3>
            <ul className="space-y-2">
              {allUpcomingEvents.slice(0, 5).map((event) => {
                const lunar = gregorianToLunar(event.gregorianDate);
                return (
                  <DayRow
                    key={`${event.isShared ? "shared" : "personal"}-${event.id}-${event.gregorianDate.getTime()}`}
                    tone={event.isShared ? "shared" : "own"}
                    icon={
                      event.eventType === "ancestor_worship"
                        ? Flower2
                        : Calendar
                    }
                    title={getEventTitle(event)}
                    detail={`${lunar.day}/${lunar.month}${lunar.isLeapMonth ? " nhuận" : ""} ÂL · ${formatVietnameseDate(event.gregorianDate, "numeric")}`}
                    note={event.sharedByName && `từ ${event.sharedByName}`}
                    date={event.gregorianDate}
                    onOpen={openDay}
                  />
                );
              })}
            </ul>
          </section>
        )}

        <section className="space-y-3">
          <h3 className="text-muted-foreground text-sm font-medium">
            Ngày Rằm, {vietnameseText.mong1}
          </h3>
          <ul className="space-y-2">
            {lunarDays.map(({ name, date, info }) => (
              <DayRow
                key={name}
                tone="lunar"
                icon={info.day === 1 ? Star : Moon}
                title={`${name} ${info.monthName}${info.isLeapMonth ? " nhuận" : ""}`}
                detail={formatVietnameseDate(toWireDate(date), "numeric")}
                date={date}
                onOpen={openDay}
              />
            ))}
          </ul>
        </section>
      </CardContent>

      <DateDetailDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        date={selectedDate}
      />
    </Card>
  );
}

interface DayRowProps {
  tone: keyof typeof TONES;
  icon: LucideIcon;
  title: string;
  detail: string;
  note?: string | null;
  date: Date;
  onOpen: (date: Date) => void;
}

function DayRow({
  tone,
  icon: Icon,
  title,
  detail,
  note,
  date,
  onOpen,
}: DayRowProps) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(date)}
        className="hover:bg-muted/50 focus-visible:ring-ring/50 flex w-full cursor-pointer items-center gap-3 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-[3px]"
      >
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full",
            TONES[tone].icon,
          )}
        >
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm font-medium">{title}</span>
          <span className="text-muted-foreground block text-xs">{detail}</span>
          {note && (
            <span className="block truncate text-xs text-purple-700">
              {note}
            </span>
          )}
        </span>
        <span
          className={cn(
            "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
            TONES[tone].pill,
          )}
        >
          {formatDaysUntil(daysUntilVietnam(date))}
        </span>
      </button>
    </li>
  );
}
