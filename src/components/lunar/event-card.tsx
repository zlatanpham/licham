"use client";

import { useState } from "react";
import { Calendar, Edit, Flower2, ScrollText, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PrayerPreviewDialog } from "@/components/prayers/prayer-preview-dialog";
import { daysUntilVietnam, gregorianToLunar } from "@/lib/lunar-calendar";
import {
  nextOccurrence,
  occurrenceInLunarYear,
  toWireDate,
  vietnamToday,
  type LunarEventDate,
} from "@/lib/event-occurrences";
import { cn } from "@/lib/utils";
import {
  formatDaysUntil,
  formatVietnameseDate,
  getEventTitle,
} from "@/lib/vietnamese-localization";

/** The day an event is listed under: its next one, or its last if it is over. */
export function eventDisplayDate(event: LunarEventDate): Date | null {
  return (
    nextOccurrence(event, vietnamToday())?.date ??
    occurrenceInLunarYear(event, event.lunarYear)
  );
}

interface EventCardProps {
  event: LunarEventDate & {
    title: string;
    description?: string | null;
    eventType?: string;
    ancestorName?: string | null;
    ancestorPrecall?: string | null;
  };
  /** Set when the event belongs to someone else. */
  sharedBy?: { id: string; name: string | null; email: string | null };
  /** Off where the sharer is already named above the card. */
  showSharer?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function EventCard({
  event,
  sharedBy,
  showSharer = true,
  onEdit,
  onDelete,
}: EventCardProps) {
  const [showPrayer, setShowPrayer] = useState(false);

  const isAncestorWorship = event.eventType === "ancestor_worship";
  const Icon = isAncestorWorship ? Flower2 : Calendar;
  const title = getEventTitle(event);
  const date = eventDisplayDate(event);
  const lunar = date && gregorianToLunar(date);
  const prayerType = isAncestorWorship
    ? "ancestor"
    : event.lunarDay === 1
      ? "mong1"
      : event.lunarDay === 15
        ? "ram15"
        : null;

  return (
    <div className="bg-card flex items-start gap-3 rounded-lg border p-3 sm:p-4">
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full",
          sharedBy
            ? "bg-purple-100 text-purple-600"
            : "bg-blue-100 text-blue-600",
        )}
      >
        <Icon className="size-4" />
      </span>

      <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-sm font-medium sm:text-base">{title}</h3>
            {date && (
              <Badge variant="secondary">
                {formatDaysUntil(daysUntilVietnam(date))}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground flex flex-wrap gap-x-3 text-sm">
            {date && lunar ? (
              <>
                <span>
                  {lunar.dayName} {lunar.monthName}
                  {lunar.isLeapMonth && " nhuận"}
                </span>
                <span>{formatVietnameseDate(toWireDate(date), "full")}</span>
              </>
            ) : (
              <span>Ngày âm lịch này không tồn tại</span>
            )}
            {event.isRecurring && <span>Lặp lại hàng năm</span>}
          </p>
          {event.description && (
            <p className="text-muted-foreground line-clamp-2 text-sm">
              {event.description}
            </p>
          )}
          {sharedBy && showSharer && (
            <p className="truncate text-sm text-purple-700">
              từ {sharedBy.name ?? sharedBy.email}
            </p>
          )}
        </div>
        {prayerType && lunar && (
          <Button
            variant="outline"
            size="sm"
            className="mt-2 sm:mt-0"
            onClick={() => setShowPrayer(true)}
          >
            <ScrollText />
            Xem sớ
          </Button>
        )}
      </div>

      {(onEdit ?? onDelete) && (
        <div className="flex shrink-0 items-center sm:self-center">
          {onEdit && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onEdit}
              aria-label={`Chỉnh sửa ${title}`}
            >
              <Edit />
            </Button>
          )}
          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive"
              onClick={onDelete}
              aria-label={`Xóa ${title}`}
            >
              <Trash2 />
            </Button>
          )}
        </div>
      )}

      {prayerType && date && lunar && (
        <PrayerPreviewDialog
          open={showPrayer}
          onOpenChange={setShowPrayer}
          type={prayerType}
          lunarDate={{ ...lunar, yearName: lunar.zodiacYear, solarDate: date }}
          ancestorName={event.ancestorName ?? undefined}
          ancestorPrecall={event.ancestorPrecall ?? undefined}
          ownerUserId={sharedBy?.id}
        />
      )}
    </div>
  );
}

/** Upcoming events first, soonest at the top; finished ones after, latest first. */
export function sortByDisplayDate<T extends LunarEventDate>(events: T[]): T[] {
  const today = vietnamToday().getTime();
  const rank = (event: T) => {
    const time = eventDisplayDate(event)?.getTime() ?? 0;
    return time >= today ? time - today : 1e15 + today - time;
  };
  return events
    .map((event) => ({ event, rank: rank(event) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ event }) => event);
}

/** Placeholder with the height of a card. */
export function EventCardSkeleton() {
  return <div className="bg-muted h-[74px] animate-pulse rounded-lg" />;
}
