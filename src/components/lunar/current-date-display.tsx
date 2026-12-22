"use client";

import { useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { Calendar, Flower2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateDetailDialog } from "@/components/lunar/date-detail-dialog";
import { DayAlmanac } from "@/components/lunar/day-almanac";
import { toWireDate } from "@/lib/event-occurrences";
import { gregorianToLunar } from "@/lib/lunar-calendar";
import { cn } from "@/lib/utils";
import {
  formatVietnameseDate,
  getEventTitle,
  getVietnameseDayAssessment,
  vietnameseText,
} from "@/lib/vietnamese-localization";
import { api } from "@/trpc/react";

export function CurrentDateDisplay() {
  const { data: session } = useSession();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const lunarDate = useMemo(() => gregorianToLunar(new Date()), []);
  const assessment = getVietnameseDayAssessment(lunarDate.day);

  // Get today's date range for fetching events
  const todayDateRange = useMemo(() => {
    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }, []);

  // Fetch today's personal events
  const { data: todaysEvents } = api.lunarEvents.getByDateRange.useQuery(
    {
      startDate: todayDateRange.start,
      endDate: todayDateRange.end,
    },
    {
      enabled: !!session?.user,
    },
  );

  // Fetch today's shared events
  const { data: todaysSharedEvents } =
    api.eventSharing.getSharedEvents.useQuery(
      {
        startDate: todayDateRange.start,
        endDate: todayDateRange.end,
      },
      {
        enabled: !!session?.user,
      },
    );

  // Combine personal and shared events for today
  const allTodaysEvents = useMemo(() => {
    const personal = (todaysEvents || []).map((event) => ({
      ...event,
      isShared: false as const,
      sharedByName: null as string | null,
    }));

    const shared = (todaysSharedEvents || [])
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
  }, [todaysEvents, todaysSharedEvents]);

  return (
    <Card>
      <CardHeader className="px-4 sm:px-6">
        <CardTitle className="flex min-h-6 items-center gap-2">
          {vietnameseText.currentLunarDate}
          {assessment.type !== "neutral" && (
            <Badge
              variant={
                assessment.type === "auspicious" ? "default" : "destructive"
              }
            >
              {assessment.type === "auspicious" ? "Ngày tốt" : "Ngày xấu"}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 px-4 sm:px-6">
        <div>
          <p className="text-2xl font-bold text-balance">
            {lunarDate.dayName} {lunarDate.monthName}
            {lunarDate.isLeapMonth && " nhuận"}
          </p>
          <p className="text-muted-foreground mt-1">
            {formatVietnameseDate(toWireDate(todayDateRange.start), "full")}
          </p>
        </div>

        {assessment.type !== "neutral" && (
          <p className="text-sm">{assessment.description}</p>
        )}

        <DayAlmanac date={todayDateRange.start} lunarDate={lunarDate} />

        {allTodaysEvents.length > 0 && (
          <ul className="space-y-2">
            {allTodaysEvents.map((event) => {
              const Icon =
                event.eventType === "ancestor_worship" ? Flower2 : Calendar;
              return (
                <li
                  key={`${event.isShared ? "shared" : "personal"}-${event.id}`}
                >
                  <button
                    type="button"
                    onClick={() => setIsDialogOpen(true)}
                    className="hover:bg-muted/50 focus-visible:ring-ring/50 flex w-full cursor-pointer items-center gap-3 rounded-lg border p-2 text-left transition-colors outline-none focus-visible:ring-[3px]"
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-full",
                        event.isShared
                          ? "bg-purple-100 text-purple-600"
                          : "bg-blue-100 text-blue-600",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 text-sm font-medium">
                      {getEventTitle(event)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <DateDetailDialog
        date={todayDateRange.start}
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
      />
    </Card>
  );
}
