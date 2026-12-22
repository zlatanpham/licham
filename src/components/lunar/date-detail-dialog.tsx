"use client";

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { Flower2, Plus, ScrollText, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginDialog } from "@/components/login-dialog";
import { PrayerPreviewDialog } from "@/components/prayers/prayer-preview-dialog";
import { CreateEventDialog } from "@/components/lunar/create-event-dialog";
import { AuspiciousHours, DayAlmanac } from "@/components/lunar/day-almanac";
import {
  dayKey,
  occurrencesBetween,
  toWireDate,
} from "@/lib/event-occurrences";
import { getVietnameseHoliday, gregorianToLunar } from "@/lib/lunar-calendar";
import { cn } from "@/lib/utils";
import {
  formatVietnameseDate,
  getEventTitle,
} from "@/lib/vietnamese-localization";
import { api } from "@/trpc/react";

interface DateDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The day to show; everything about it is looked up here. */
  date: Date | null;
}

export function DateDetailDialog({
  open,
  onOpenChange,
  date,
}: DateDetailDialogProps) {
  if (!date) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DayDetails date={date} />
      </DialogContent>
    </Dialog>
  );
}

interface PrayerRequest {
  type: "mong1" | "ram15" | "ancestor";
  ancestorName?: string | null;
  ancestorPrecall?: string | null;
  ownerUserId?: string;
}

function DayDetails({ date }: { date: Date }) {
  const { data: session } = useSession();
  const isSignedIn = !!session?.user;
  const [prayer, setPrayer] = useState<PrayerRequest | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  // Stable, since the create dialog refills its form when this changes
  const lunarDate = useMemo(() => gregorianToLunar(date), [date]);
  const holiday = getVietnameseHoliday(
    lunarDate.month,
    lunarDate.day,
    date,
    lunarDate.isLeapMonth,
  );
  const prayerType =
    lunarDate.day === 1 ? "mong1" : lunarDate.day === 15 ? "ram15" : null;

  const { data: ownEvents, isPending } = api.lunarEvents.getAll.useQuery(
    { includeInactive: false },
    { enabled: isSignedIn, staleTime: 5 * 60 * 1000 },
  );
  const { data: sharedEvents } =
    api.eventSharing.getSharedEventsForCalendar.useQuery(
      { year: date.getFullYear(), month: date.getMonth() },
      { enabled: isSignedIn },
    );

  const ownToday = (ownEvents ?? []).filter(
    (event) => occurrencesBetween(event, date, date).length > 0,
  );
  const sharedToday = (sharedEvents ?? []).filter(
    (event) => dayKey(event.gregorianDate) === dayKey(date),
  );

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle>
          {formatVietnameseDate(toWireDate(date), "full")}
        </DialogTitle>
        <DialogDescription>
          Âm lịch: {lunarDate.dayName} {lunarDate.monthName}
          {lunarDate.isLeapMonth && " nhuận"} năm {lunarDate.zodiacYear}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-5">
        {holiday && (
          <p className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
            <Sparkles className="size-4 shrink-0" />
            {holiday}
          </p>
        )}

        {prayerType && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-sm text-amber-800">
              {lunarDate.culturalSignificance}
            </p>
            {isSignedIn && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPrayer({ type: prayerType })}
              >
                <ScrollText />
                Xem sớ
              </Button>
            )}
          </div>
        )}

        <DayAlmanac date={date} lunarDate={lunarDate} />
        <AuspiciousHours date={date} />

        <section className="space-y-3 border-t pt-5">
          <div className="flex min-h-8 items-center justify-between gap-2">
            <h4 className="text-sm font-medium">Sự kiện của bạn</h4>
            {isSignedIn && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCreateDialog(true)}
              >
                <Plus />
                Thêm sự kiện
              </Button>
            )}
          </div>

          {!isSignedIn ? (
            <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-3 rounded-lg p-3">
              <p className="text-muted-foreground text-sm">
                Đăng nhập để xem và thêm sự kiện
              </p>
              <LoginDialog>
                <Button variant="outline" size="sm">
                  Đăng nhập
                </Button>
              </LoginDialog>
            </div>
          ) : isPending ? (
            <Skeleton className="h-5 w-3/5" />
          ) : ownToday.length > 0 ? (
            <ul className="space-y-2">
              {ownToday.map((event) => (
                <DayEvent key={event.id} event={event} onPrayer={setPrayer} />
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">
              Không có sự kiện nào trong ngày này.
            </p>
          )}
        </section>

        {sharedToday.length > 0 && (
          <section className="space-y-3">
            <h4 className="text-sm font-medium">Sự kiện được chia sẻ</h4>
            <ul className="space-y-2">
              {sharedToday.map((event) => (
                <DayEvent
                  key={event.id}
                  event={event}
                  sharedBy={event.sharedBy}
                  onPrayer={setPrayer}
                />
              ))}
            </ul>
          </section>
        )}
      </div>

      <PrayerPreviewDialog
        open={!!prayer}
        onOpenChange={(open) => !open && setPrayer(null)}
        type={prayer?.type ?? "ancestor"}
        lunarDate={{
          day: lunarDate.day,
          month: lunarDate.month,
          year: lunarDate.year,
          dayName: lunarDate.dayName,
          monthName: lunarDate.monthName,
          yearName: lunarDate.zodiacYear,
          solarDate: date,
        }}
        ancestorName={prayer?.ancestorName ?? undefined}
        ancestorPrecall={prayer?.ancestorPrecall ?? undefined}
        ownerUserId={prayer?.ownerUserId}
      />

      <CreateEventDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        initialLunarDate={lunarDate}
      />
    </>
  );
}

interface DayEventProps {
  event: {
    title: string;
    eventType?: string;
    ancestorName?: string | null;
    ancestorPrecall?: string | null;
  };
  sharedBy?: { id: string; name: string | null; email: string | null };
  onPrayer: (prayer: PrayerRequest) => void;
}

function DayEvent({ event, sharedBy, onPrayer }: DayEventProps) {
  const isAncestorWorship = event.eventType === "ancestor_worship";
  return (
    <li
      className={cn(
        "flex min-h-12 items-center gap-3 rounded-lg border px-3 py-1.5 text-sm",
        sharedBy
          ? "border-purple-200 bg-purple-50 text-purple-800"
          : "border-blue-200 bg-blue-50 text-blue-800",
      )}
    >
      {isAncestorWorship ? (
        <Flower2 className="size-4 shrink-0" />
      ) : (
        <span className="mx-1 size-2 shrink-0 rounded-full bg-current" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-medium">{getEventTitle(event)}</p>
        {sharedBy && (
          <p className="truncate text-xs">
            từ {sharedBy.name ?? sharedBy.email}
          </p>
        )}
      </div>
      {isAncestorWorship && (
        <Button
          variant="outline"
          size="sm"
          className="text-foreground"
          onClick={() =>
            onPrayer({
              type: "ancestor",
              ancestorName: event.ancestorName,
              ancestorPrecall: event.ancestorPrecall,
              ownerUserId: sharedBy?.id,
            })
          }
        >
          <ScrollText />
          Xem sớ
        </Button>
      )}
    </li>
  );
}
