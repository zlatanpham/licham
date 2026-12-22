"use client";

import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EventCardSkeleton } from "@/components/lunar/event-card";
import { SharerGroup } from "@/components/sharing/sharer-group";
import { api } from "@/trpc/react";
import { Users, ArrowLeft } from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";

export default function SharedEventsPage() {
  const { data: session } = useSession();

  const { data: sharedEvents, isPending } =
    api.eventSharing.getSharedEvents.useQuery({}, { enabled: !!session?.user });

  // Group events by sharer
  const eventsBySharer = useMemo(() => {
    if (!sharedEvents) return new Map();

    const grouped = new Map<
      string,
      {
        sharer: {
          id: string;
          name: string | null;
          email: string | null;
          image: string | null;
        };
        events: typeof sharedEvents;
      }
    >();

    for (const event of sharedEvents) {
      if (!event.sharedBy) continue;

      const sharerId = event.sharedBy.id;
      if (!grouped.has(sharerId)) {
        grouped.set(sharerId, {
          sharer: event.sharedBy,
          events: [],
        });
      }
      grouped.get(sharerId)!.events.push(event);
    }

    return grouped;
  }, [sharedEvents]);

  return (
    <div className="space-y-6 py-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" asChild>
            <Link
              href="/events?tab=shared"
              aria-label="Quay lại Sự kiện âm lịch"
            >
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <h1 className="text-2xl font-bold sm:text-3xl">
            Sự kiện được chia sẻ
          </h1>
        </div>
        <Button variant="outline" asChild>
          <Link href="/sharing">
            <Users />
            Quản lý chia sẻ
          </Link>
        </Button>
      </div>

      {/* Events grouped by sharer */}
      {isPending ? (
        <div className="space-y-4">
          <EventCardSkeleton />
          <EventCardSkeleton />
          <EventCardSkeleton />
        </div>
      ) : eventsBySharer.size > 0 ? (
        <div className="space-y-4">
          {Array.from(eventsBySharer.values()).map(({ sharer, events }) => (
            <SharerGroup key={sharer.id} sharer={sharer} events={events} />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-8 text-center">
            <Users className="text-muted-foreground mx-auto mb-4 size-10" />
            <h3 className="mb-2 text-lg font-semibold">
              Chưa có sự kiện được chia sẻ
            </h3>
            <p className="text-muted-foreground mb-4">
              Khi có người chia sẻ sự kiện với bạn và bạn chấp nhận, các sự kiện
              sẽ xuất hiện ở đây.
            </p>
            <Button asChild>
              <Link href="/sharing">
                <Users className="h-4 w-4" />
                Xem lời mời chia sẻ
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
