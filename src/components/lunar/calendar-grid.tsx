"use client";

import { useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateDetailDialog } from "@/components/lunar/date-detail-dialog";
import { api } from "@/trpc/react";
import { dayKey, occurrencesBetween } from "@/lib/event-occurrences";
import {
  generateVietnameseCalendarMonth,
  getVietnameseCanChiYear,
  type VietnameseCalendarDay,
} from "@/lib/lunar-calendar";
import { cn } from "@/lib/utils";
import { getEventTitle, vietnameseText } from "@/lib/vietnamese-localization";

interface CalendarGridProps {
  className?: string;
  showEvents?: boolean;
  showSharedEvents?: boolean;
}

// Extended day type with events
interface CalendarDayWithEvents extends Omit<VietnameseCalendarDay, "events"> {
  events?: Array<{
    id: string;
    title: string;
    date: Date;
    eventType?: string;
    ancestorName?: string | null;
    ancestorPrecall?: string | null;
  }>;
}

export function CalendarGrid({
  className,
  showEvents = false,
  showSharedEvents = false,
}: CalendarGridProps) {
  const { data: session } = useSession();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const calendarData = useMemo(
    () => generateVietnameseCalendarMonth(year, month),
    [year, month],
  );
  const { vietnameseMonthName, lunarYear } = calendarData.lunarMonthInfo;

  // Fetch user lunar events separately (only when needed)
  const { data: userEvents, isLoading: isLoadingEvents } =
    api.lunarEvents.getAll.useQuery(
      { includeInactive: false },
      {
        enabled: showEvents && !!session?.user,
        staleTime: 5 * 60 * 1000, // Cache for 5 minutes
      },
    );

  // Fetch shared events for the calendar (only when user is signed in)
  const { data: sharedEventsData } =
    api.eventSharing.getSharedEventsForCalendar.useQuery(
      { year, month },
      { enabled: showSharedEvents && !!session?.user },
    );

  // Convert lunar events to gregorian dates and merge with calendar days
  const daysWithEvents = useMemo(() => {
    if (!userEvents || userEvents.length === 0) {
      return calendarData.days.map((day) => ({
        ...day,
        events: undefined,
      })) as CalendarDayWithEvents[];
    }

    // Cover every day on the grid, including those of the adjacent months
    const firstDay = calendarData.days[0]!.gregorianDate;
    const lastDay = calendarData.days.at(-1)!.gregorianDate;
    const lunarEventsForMonth = userEvents.flatMap((event) =>
      occurrencesBetween(event, firstDay, lastDay).map(({ date }) => ({
        id: event.id,
        title: event.title,
        date,
        eventType: event.eventType,
        ancestorName: event.ancestorName,
        ancestorPrecall: event.ancestorPrecall,
      })),
    );

    // Merge events into calendar days
    return calendarData.days.map((day) => {
      const dayEvents = lunarEventsForMonth.filter((event) => {
        const eventDate = new Date(event.date);
        return eventDate.toDateString() === day.gregorianDate.toDateString();
      });

      return {
        ...day,
        events: dayEvents.length > 0 ? dayEvents : undefined,
      };
    });
  }, [calendarData.days, userEvents]);

  // Group shared events by date
  const sharedEventsByDate = useMemo(() => {
    const map = new Map<string, typeof sharedEventsData>();
    if (sharedEventsData) {
      for (const event of sharedEventsData) {
        const dateKey = dayKey(event.gregorianDate);
        if (!map.has(dateKey)) {
          map.set(dateKey, []);
        }
        map.get(dateKey)!.push(event);
      }
    }
    return map;
  }, [sharedEventsData]);

  const navigateMonth = (direction: "prev" | "next") => {
    setCurrentDate(new Date(year, month + (direction === "next" ? 1 : -1), 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const openDay = (date: Date) => {
    setSelectedDate(date);
    setIsDialogOpen(true);
  };

  return (
    <Card className={className}>
      <CardHeader className="px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            {vietnameseText.months[month]} năm {year}
            {isLoadingEvents && (
              <div className="border-primary size-4 animate-spin rounded-full border-2 border-t-transparent" />
            )}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={goToToday}>
              {vietnameseText.today}
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => navigateMonth("prev")}
              aria-label="Tháng trước"
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => navigateMonth("next")}
              aria-label="Tháng sau"
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
        <p className="text-muted-foreground text-sm">
          Âm lịch: {vietnameseMonthName} năm{" "}
          {getVietnameseCanChiYear(lunarYear)}
        </p>
      </CardHeader>
      <CardContent className="px-4 sm:px-6">
        <div className="mb-1 grid grid-cols-7 gap-1 sm:mb-2 sm:gap-2">
          {vietnameseText.weekdaysShort.map((day) => (
            <div
              key={day}
              className="text-muted-foreground flex h-8 items-center justify-center text-xs font-medium sm:text-sm"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {daysWithEvents.map((day) => (
            <DayCell
              key={day.gregorianDate.getTime()}
              day={day}
              ownEvents={(showEvents && day.events) || []}
              sharedEvents={
                (showSharedEvents &&
                  sharedEventsByDate.get(dayKey(day.gregorianDate))) ||
                []
              }
              onOpen={openDay}
            />
          ))}
        </div>

        <ul className="text-muted-foreground mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t pt-4 text-xs">
          <LegendItem className="border-primary border-2">
            {vietnameseText.today}
          </LegendItem>
          <LegendItem className="border border-amber-400 bg-amber-50">
            {vietnameseText.mong1}, {vietnameseText.ram}
          </LegendItem>
          <LegendItem className="bg-red-500">Ngày lễ</LegendItem>
          {showEvents && (
            <LegendItem className="bg-blue-500">Sự kiện của bạn</LegendItem>
          )}
          {showSharedEvents && (
            <LegendItem className="bg-purple-500">Được chia sẻ</LegendItem>
          )}
        </ul>
      </CardContent>

      <DateDetailDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        date={selectedDate}
      />
    </Card>
  );
}

function LegendItem({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={cn("size-2.5 rounded-full", className)} />
      {children}
    </li>
  );
}

interface CellEvent {
  title: string;
  eventType?: string;
  ancestorName?: string | null;
  ancestorPrecall?: string | null;
}

interface DayCellProps {
  day: CalendarDayWithEvents;
  ownEvents: CellEvent[];
  sharedEvents: CellEvent[];
  onOpen: (date: Date) => void;
}

function DayCell({ day, ownEvents, sharedEvents, onOpen }: DayCellProps) {
  const { gregorianDate, lunarDate, vietnameseHoliday: holiday } = day;
  const isFirst = lunarDate.day === 1;
  const monthSuffix = isFirst
    ? `/${lunarDate.month}${lunarDate.isLeapMonth ? " nhuận" : ""}`
    : "";
  const label = [
    `${gregorianDate.getDate()} tháng ${gregorianDate.getMonth() + 1}`,
    `âm lịch ${lunarDate.dayName} ${lunarDate.monthName}`,
    holiday,
    ...ownEvents.map(getEventTitle),
    ...sharedEvents.map(getEventTitle),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <button
      type="button"
      onClick={() => onOpen(gregorianDate)}
      aria-label={label}
      aria-current={day.isToday ? "date" : undefined}
      className={cn(
        "flex min-h-14 min-w-0 cursor-pointer flex-col rounded-md border p-1 text-left transition-colors outline-none sm:min-h-20 sm:rounded-lg sm:p-2",
        "hover:bg-muted/50 focus-visible:ring-ring focus-visible:ring-[3px]",
        !day.isCurrentMonth && "bg-muted/30 border-muted text-muted-foreground",
        day.isImportant &&
          day.isCurrentMonth &&
          "border-amber-400 bg-amber-50 hover:bg-amber-100",
        day.isToday && "border-primary ring-primary ring-1",
      )}
    >
      <span className={cn("text-sm font-medium", day.isToday && "font-bold")}>
        {gregorianDate.getDate()}
      </span>
      <span
        className={cn(
          "text-muted-foreground w-full truncate text-xs",
          day.isImportant && "font-medium text-amber-700",
        )}
      >
        <span className="sm:hidden">
          {lunarDate.day}
          {monthSuffix}
        </span>
        <span className="hidden sm:inline">
          {lunarDate.dayName}
          {monthSuffix}
        </span>
      </span>

      {/* Phones have no room for names: a dot says there is something to open */}
      <span className="mt-auto flex gap-0.5 pt-1 sm:hidden">
        {holiday && <span className="size-1.5 rounded-full bg-red-500" />}
        {ownEvents.length > 0 && (
          <span className="size-1.5 rounded-full bg-blue-500" />
        )}
        {sharedEvents.length > 0 && (
          <span className="size-1.5 rounded-full bg-purple-500" />
        )}
      </span>

      <span className="hidden w-full flex-col gap-1 sm:flex">
        {holiday && (
          <span className="line-clamp-2 text-xs font-medium text-red-600">
            {holiday}
          </span>
        )}
        <EventChip events={ownEvents} className="bg-blue-100 text-blue-800" />
        <EventChip
          events={sharedEvents}
          className="bg-purple-100 text-purple-800"
        />
      </span>
    </button>
  );
}

/** First event of a day, with a count when there are more. */
function EventChip({
  events,
  className,
}: {
  events: CellEvent[];
  className: string;
}) {
  const [first] = events;
  if (!first) return null;
  return (
    <span
      className={cn(
        "mt-1 flex items-center gap-1 rounded px-1 py-0.5 text-xs",
        className,
      )}
    >
      <span className="truncate">{getEventTitle(first)}</span>
      {events.length > 1 && (
        <span className="shrink-0 font-medium">+{events.length - 1}</span>
      )}
    </span>
  );
}
