"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Calendar, Download, Plus, Search, Share2, Users } from "lucide-react";
import { CalendarGrid } from "@/components/lunar/calendar-grid";
import { CreateEventDialog } from "@/components/lunar/create-event-dialog";
import { DeleteEventDialog } from "@/components/lunar/delete-event-dialog";
import { EditEventDialog } from "@/components/lunar/edit-event-dialog";
import {
  EventCard,
  EventCardSkeleton,
  sortByDisplayDate,
} from "@/components/lunar/event-card";
import { ExportCalendarDialog } from "@/components/lunar/export-calendar-dialog";
import { ShareInviteDialog } from "@/components/sharing/share-invite-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getEventTitle, toSearchKey } from "@/lib/vietnamese-localization";
import { api, type RouterOutputs } from "@/trpc/react";

type LunarEvent = RouterOutputs["lunarEvents"]["getAll"][number];

const VALID_TABS = ["lunar", "shared", "calendar"] as const;
type TabValue = (typeof VALID_TABS)[number];

export default function EventsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentTab = useMemo(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam && VALID_TABS.includes(tabParam as TabValue)) {
      return tabParam as TabValue;
    }
    return "lunar";
  }, [searchParams]);

  const handleTabChange = useCallback(
    (value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value === "lunar") {
        params.delete("tab");
      } else {
        params.set("tab", value);
      }
      const queryString = params.toString();
      router.push(queryString ? `?${queryString}` : "/events", {
        scroll: false,
      });
    },
    [router, searchParams],
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<LunarEvent | null>(null);

  // isPending also covers the time before the session is known; otherwise the
  // page would claim there are no events while it is still loading.
  const { data: events, isPending: eventsLoading } =
    api.lunarEvents.getAll.useQuery(
      { includeInactive: false },
      { enabled: !!session?.user },
    );
  const { data: sharedEvents, isPending: sharedLoading } =
    api.eventSharing.getSharedEvents.useQuery({}, { enabled: !!session?.user });

  const sortedEvents = useMemo(() => sortByDisplayDate(events ?? []), [events]);
  const sortedSharedEvents = useMemo(
    () => sortByDisplayDate(sharedEvents ?? []),
    [sharedEvents],
  );

  const searchKey = toSearchKey(searchTerm.trim());
  const filteredEvents = sortedEvents.filter((event) =>
    toSearchKey(
      `${getEventTitle(event)} ${event.title} ${event.description ?? ""}`,
    ).includes(searchKey),
  );

  return (
    <div className="space-y-6 py-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold sm:text-3xl">Sự kiện âm lịch</h1>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button
            onClick={() => setShowCreateDialog(true)}
            className="order-first col-span-2 sm:order-last"
          >
            <Plus />
            Tạo sự kiện
          </Button>
          <Button variant="outline" onClick={() => setShowShareDialog(true)}>
            <Share2 />
            Chia sẻ
          </Button>
          <Button variant="outline" onClick={() => setShowExportDialog(true)}>
            <Download />
            Xuất lịch
          </Button>
        </div>
      </div>

      <Tabs
        value={currentTab}
        onValueChange={handleTabChange}
        className="gap-6"
      >
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="lunar" className="sm:px-3">
            Của tôi
          </TabsTrigger>
          <TabsTrigger value="shared" className="sm:px-3">
            Được chia sẻ
            {sortedSharedEvents.length > 0 && (
              <span className="rounded-full bg-purple-100 px-1.5 text-xs text-purple-700">
                {sortedSharedEvents.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="calendar" className="sm:px-3">
            Xem lịch
          </TabsTrigger>
        </TabsList>

        <TabsContent value="lunar" className="space-y-4">
          {eventsLoading ? (
            <EventListSkeleton />
          ) : events?.length ? (
            <>
              <div className="flex items-center gap-3">
                <div className="relative max-w-md flex-1">
                  <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                  <Input
                    type="search"
                    aria-label="Tìm kiếm sự kiện"
                    placeholder="Tìm kiếm sự kiện..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <p
                  className="text-muted-foreground shrink-0 text-sm"
                  role="status"
                >
                  {filteredEvents.length} sự kiện
                </p>
              </div>
              {filteredEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onEdit={() => {
                    setSelectedEvent(event);
                    setShowEditDialog(true);
                  }}
                  onDelete={() => {
                    setSelectedEvent(event);
                    setShowDeleteDialog(true);
                  }}
                />
              ))}
              {filteredEvents.length === 0 && (
                <div className="space-y-3 py-12 text-center">
                  <p className="text-muted-foreground">
                    Không tìm thấy sự kiện nào khớp với “{searchTerm.trim()}”
                  </p>
                  <Button variant="outline" onClick={() => setSearchTerm("")}>
                    Xóa tìm kiếm
                  </Button>
                </div>
              )}
            </>
          ) : (
            <Card>
              <CardContent className="py-8 text-center">
                <Calendar className="text-muted-foreground mx-auto mb-4 size-10" />
                <h2 className="mb-2 text-lg font-semibold">Chưa có sự kiện</h2>
                <p className="text-muted-foreground mb-4">
                  Thêm ngày giỗ, sinh nhật âm lịch để được nhắc trước.
                </p>
                <Button onClick={() => setShowCreateDialog(true)}>
                  <Plus />
                  Tạo sự kiện đầu tiên
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="shared" className="space-y-4">
          {sharedLoading ? (
            <EventListSkeleton />
          ) : sortedSharedEvents.length > 0 ? (
            <>
              {sortedSharedEvents.slice(0, 10).map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  sharedBy={event.sharedBy}
                />
              ))}
              <div className="text-center">
                <Button variant="outline" asChild>
                  <Link href="/events/shared">
                    {sortedSharedEvents.length > 10
                      ? `Xem tất cả ${sortedSharedEvents.length} sự kiện`
                      : "Xem theo người chia sẻ"}
                  </Link>
                </Button>
              </div>
            </>
          ) : (
            <Card>
              <CardContent className="py-8 text-center">
                <Users className="text-muted-foreground mx-auto mb-4 size-10" />
                <h2 className="mb-2 text-lg font-semibold">
                  Chưa có sự kiện được chia sẻ
                </h2>
                <p className="text-muted-foreground mb-4">
                  Khi có người chia sẻ sự kiện với bạn và bạn chấp nhận, các sự
                  kiện sẽ xuất hiện ở đây.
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
        </TabsContent>

        <TabsContent value="calendar" className="space-y-6">
          <CalendarGrid showEvents={true} showSharedEvents={true} />
        </TabsContent>
      </Tabs>

      <CreateEventDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
      />

      <EditEventDialog
        open={showEditDialog}
        onOpenChange={(open) => {
          setShowEditDialog(open);
          // Clearing it makes the form start fresh next time
          if (!open) setSelectedEvent(null);
        }}
        event={selectedEvent}
      />

      <DeleteEventDialog
        open={showDeleteDialog}
        onOpenChange={(open) => {
          setShowDeleteDialog(open);
          if (!open) setSelectedEvent(null);
        }}
        event={selectedEvent}
      />

      <ExportCalendarDialog
        open={showExportDialog}
        onOpenChange={setShowExportDialog}
      />

      <ShareInviteDialog
        open={showShareDialog}
        onOpenChange={setShowShareDialog}
      />
    </div>
  );
}

function EventListSkeleton() {
  return Array.from({ length: 4 }, (_, i) => <EventCardSkeleton key={i} />);
}
