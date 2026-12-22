import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { gregorianToLunar } from "@/lib/lunar-calendar";
import { occurrencesBetween } from "@/lib/event-occurrences";

/**
 * Generate iCalendar (ICS) format content
 */
function generateICalendarContent(
  events: Array<{
    id: string;
    title: string;
    description?: string | null;
    date: Date;
    eventType: "lunar" | "personal" | "shared";
  }>,
): string {
  const now = new Date();
  const timestamp = now.toISOString().replace(/[-:]/g, "").split(".")[0]! + "Z";

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Vietnamese Lunar Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  events.forEach((event) => {
    // Use local date to avoid timezone conversion issues
    const year = event.date.getFullYear();
    const month = String(event.date.getMonth() + 1).padStart(2, "0");
    const day = String(event.date.getDate()).padStart(2, "0");
    const startDate = `${year}${month}${day}`;
    const eventId = `${event.id}@vietnamese-lunar-calendar.local`;

    ics.push(
      "BEGIN:VEVENT",
      `UID:${eventId}`,
      `DTSTART;VALUE=DATE:${startDate}`,
      `DTEND;VALUE=DATE:${startDate}`,
      `DTSTAMP:${timestamp}`,
      `SUMMARY:${event.title}`,
      event.description ? `DESCRIPTION:${event.description}` : "",
      `CATEGORIES:${event.eventType === "lunar" ? "Vietnamese Lunar Calendar" : event.eventType === "shared" ? "Shared Event" : "Personal Event"}`,
      "END:VEVENT",
    );
  });

  ics.push("END:VCALENDAR");

  return ics.filter((line) => line !== "").join("\r\n");
}

export const calendarExportRouter = createTRPCRouter({
  /**
   * Export calendar events for a specific year
   */
  exportYear: protectedProcedure
    .input(
      z.object({
        year: z.number().min(1900).max(2100).default(new Date().getFullYear()),
        includeLunarEvents: z.boolean().default(true),
        includePersonalEvents: z.boolean().default(true),
        includeSharedEvents: z.boolean().default(true),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const events: Array<{
        id: string;
        title: string;
        description?: string | null;
        date: Date;
        eventType: "lunar" | "personal" | "shared";
      }> = [];

      const yearStart = new Date(input.year, 0, 1);
      const yearEnd = new Date(input.year, 11, 31);

      // Get lunar calendar events (important dates like Mồng 1, Rằm)
      if (input.includeLunarEvents) {
        // Walk the Gregorian year so that it also covers the last months of the
        // previous lunar year and any leap month
        for (
          let date = yearStart;
          date <= yearEnd;
          date = new Date(input.year, date.getMonth(), date.getDate() + 1)
        ) {
          const lunar = gregorianToLunar(date);
          if (lunar.day !== 1 && lunar.day !== 15) continue;

          const isMong1 = lunar.day === 1;
          const month = `${lunar.month}${lunar.isLeapMonth ? " nhuận" : ""}`;
          const uid = `${lunar.year}-${lunar.month}${lunar.isLeapMonth ? "-leap" : ""}`;
          events.push({
            id: `lunar-${isMong1 ? "mong1" : "ram"}-${uid}`,
            title: `${isMong1 ? "Mồng 1" : "Rằm"} tháng ${month} âm lịch`,
            description: isMong1
              ? `Ngày đầu tháng âm lịch - Mồng một tháng ${month} năm ${lunar.year}`
              : `Ngày rằm tháng âm lịch - Rằm tháng ${month} năm ${lunar.year}`,
            date,
            eventType: "lunar",
          });
        }
      }

      // Get personal events from both tables
      if (input.includePersonalEvents) {
        // Get events from LunarEvent table
        const lunarEvents = await ctx.db.lunarEvent.findMany({
          where: {
            userId,
            isActive: true,
          },
        });

        // Get events from VietnameseLunarEvent table
        const vietnameseLunarEvents =
          await ctx.db.vietnameseLunarEvent.findMany({
            where: {
              userId,
              isActive: true,
            },
          });

        // Process LunarEvent entries
        for (const event of lunarEvents) {
          for (const { date, lunarYear } of occurrencesBetween(
            event,
            yearStart,
            yearEnd,
          )) {
            events.push({
              id: event.isRecurring
                ? `lunar-event-${event.id}-${lunarYear}`
                : `lunar-event-${event.id}`,
              title: event.title,
              description: event.description,
              date,
              eventType: "personal",
            });
          }
        }

        // Process VietnameseLunarEvent entries
        for (const event of vietnameseLunarEvents) {
          for (const { date, lunarYear } of occurrencesBetween(
            event,
            yearStart,
            yearEnd,
          )) {
            events.push({
              id: event.isRecurring
                ? `vietnamese-event-${event.id}-${lunarYear}`
                : `vietnamese-event-${event.id}`,
              title: event.title,
              description: event.description,
              date,
              eventType: "personal",
            });
          }
        }
      }

      // Get shared events from other users
      if (input.includeSharedEvents) {
        const userEmail = ctx.session.user.email?.toLowerCase();

        // Get accepted shares where current user is the recipient
        const acceptedShares = await ctx.db.eventShare.findMany({
          where: {
            status: "ACCEPTED",
            OR: [
              { recipientId: userId },
              ...(userEmail
                ? [{ recipientEmail: userEmail, recipientId: null }]
                : []),
            ],
          },
          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        });

        if (acceptedShares.length > 0) {
          // Create a map of ownerId to sharer info for quick lookup
          const ownerMap = new Map(
            acceptedShares.map((share) => [
              share.ownerId,
              share.owner.name ?? share.owner.email ?? "Unknown",
            ]),
          );
          const ownerIds = acceptedShares.map((share) => share.ownerId);

          // Fetch all events from all share owners at once
          const sharedLunarEvents = await ctx.db.lunarEvent.findMany({
            where: {
              userId: { in: ownerIds },
              isActive: true,
            },
          });

          // Process shared LunarEvent entries
          for (const event of sharedLunarEvents) {
            for (const { date, lunarYear } of occurrencesBetween(
              event,
              yearStart,
              yearEnd,
            )) {
              events.push({
                id: event.isRecurring
                  ? `shared-${event.id}-${lunarYear}`
                  : `shared-${event.id}`,
                title: `${event.title} [from ${ownerMap.get(event.userId) ?? "Unknown"}]`,
                description: event.description,
                date,
                eventType: "shared",
              });
            }
          }
        }
      }

      // Sort events by date
      events.sort((a, b) => a.date.getTime() - b.date.getTime());

      // Generate ICS content
      const icsContent = generateICalendarContent(events);

      return {
        filename: `vietnamese-calendar-${input.year}.ics`,
        content: icsContent,
        eventCount: events.length,
        year: input.year,
      };
    }),
});
