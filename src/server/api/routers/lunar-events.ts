import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import {
  gregorianToLunar,
  isValidLunarDate,
  formatLunarDate,
} from "@/lib/lunar-calendar";
import {
  fromWireRange,
  occurrenceInLunarYear,
  occurrencesBetween,
  toWireDate,
  vietnamToday,
  type LunarEventDate,
} from "@/lib/event-occurrences";

/** The date an event was saved with, ready to send to the client. */
function describeSavedDate(event: LunarEventDate) {
  const date = occurrenceInLunarYear(event, event.lunarYear);
  return {
    gregorianDate: date && toWireDate(date),
    lunarDateFormatted: date
      ? formatLunarDate(gregorianToLunar(date))
      : `Âm lịch năm ${event.lunarYear} tháng ${event.lunarMonth} ngày ${event.lunarDay}`,
  };
}

/** Every occurrence of the events in a day range, soonest first. */
function expandOccurrences<T extends LunarEventDate>(
  events: T[],
  from: Date,
  to: Date,
) {
  return events
    .flatMap((event) =>
      occurrencesBetween(event, from, to).map(({ date, lunarYear }) => ({
        ...event,
        gregorianDate: toWireDate(date),
        lunarDateFormatted: formatLunarDate(gregorianToLunar(date)),
        isRecurringInstance: lunarYear !== event.lunarYear,
      })),
    )
    .sort((a, b) => a.gregorianDate.getTime() - b.gregorianDate.getTime());
}

export const lunarEventsRouter = createTRPCRouter({
  /**
   * Create a new lunar event
   */
  create: protectedProcedure
    .input(
      z.object({
        title: z
          .string()
          .min(1, "Title is required")
          .max(255, "Title too long"),
        description: z.string().optional(),
        lunarYear: z.number().min(1900).max(2100),
        lunarMonth: z.number().min(1).max(12),
        lunarDay: z.number().min(1).max(30),
        isLeapMonth: z.boolean().default(false),
        isRecurring: z.boolean().default(false),
        reminderDays: z.number().min(1).max(30).default(3),
        remindOnDay: z.boolean().default(true),
        eventType: z.enum(["general", "ancestor_worship"]).default("general"),
        ancestorName: z.string().max(255).optional(),
        ancestorPrecall: z.string().max(100).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Validate lunar date
      if (
        !isValidLunarDate(
          input.lunarYear,
          input.lunarMonth,
          input.lunarDay,
          input.isLeapMonth,
        )
      ) {
        throw new Error("Ngày âm lịch không tồn tại");
      }

      // Validate ancestor worship fields
      if (input.eventType === "ancestor_worship") {
        if (!input.ancestorName?.trim() || !input.ancestorPrecall?.trim()) {
          throw new Error("Cúng giỗ events require ancestor name and precall");
        }
      }

      const event = await ctx.db.lunarEvent.create({
        data: {
          userId,
          title: input.title,
          description: input.description,
          lunarYear: input.lunarYear,
          lunarMonth: input.lunarMonth,
          lunarDay: input.lunarDay,
          isLeapMonth: input.isLeapMonth,
          isRecurring: input.isRecurring,
          reminderDays: input.reminderDays,
          remindOnDay: input.remindOnDay,
          eventType: input.eventType,
          ancestorName:
            input.eventType === "ancestor_worship" ? input.ancestorName : null,
          ancestorPrecall:
            input.eventType === "ancestor_worship"
              ? input.ancestorPrecall
              : null,
        },
      });

      return event;
    }),

  /**
   * Update an existing lunar event
   */
  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        title: z
          .string()
          .min(1, "Title is required")
          .max(255, "Title too long")
          .optional(),
        description: z.string().optional(),
        lunarYear: z.number().min(1900).max(2100).optional(),
        lunarMonth: z.number().min(1).max(12).optional(),
        lunarDay: z.number().min(1).max(30).optional(),
        isLeapMonth: z.boolean().optional(),
        isRecurring: z.boolean().optional(),
        reminderDays: z.number().min(1).max(30).optional(),
        remindOnDay: z.boolean().optional(),
        isActive: z.boolean().optional(),
        eventType: z.enum(["general", "ancestor_worship"]).optional(),
        ancestorName: z.string().max(255).optional().nullable(),
        ancestorPrecall: z.string().max(100).optional().nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const { id, ...updateData } = input;

      // Check if event exists and belongs to user
      const existingEvent = await ctx.db.lunarEvent.findFirst({
        where: { id, userId },
      });

      if (!existingEvent) {
        throw new Error("Event not found or access denied");
      }

      // If lunar date is being updated, validate it
      const lunarYear = updateData.lunarYear ?? existingEvent.lunarYear;
      const lunarMonth = updateData.lunarMonth ?? existingEvent.lunarMonth;
      const lunarDay = updateData.lunarDay ?? existingEvent.lunarDay;

      const isLeapMonth = updateData.isLeapMonth ?? existingEvent.isLeapMonth;

      // Only a changed date is validated, so an event saved before a rule change
      // can still have its other fields edited.
      const dateChanged =
        lunarYear !== existingEvent.lunarYear ||
        lunarMonth !== existingEvent.lunarMonth ||
        lunarDay !== existingEvent.lunarDay ||
        isLeapMonth !== existingEvent.isLeapMonth;

      if (
        dateChanged &&
        !isValidLunarDate(lunarYear, lunarMonth, lunarDay, isLeapMonth)
      ) {
        throw new Error("Ngày âm lịch không tồn tại");
      }

      // Validate ancestor worship fields
      const eventType = updateData.eventType ?? existingEvent.eventType;
      if (eventType === "ancestor_worship") {
        const ancestorName =
          updateData.ancestorName ?? existingEvent.ancestorName;
        const ancestorPrecall =
          updateData.ancestorPrecall ?? existingEvent.ancestorPrecall;
        if (!ancestorName?.trim() || !ancestorPrecall?.trim()) {
          throw new Error("Cúng giỗ events require ancestor name and precall");
        }
      }

      // Clear ancestor fields if switching to general
      const finalUpdateData = {
        ...updateData,
        ...(updateData.eventType === "general" && {
          ancestorName: null,
          ancestorPrecall: null,
        }),
      };

      const updatedEvent = await ctx.db.lunarEvent.update({
        where: { id },
        data: finalUpdateData,
      });

      return updatedEvent;
    }),

  /**
   * Delete a lunar event
   */
  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Check if event exists and belongs to user
      const existingEvent = await ctx.db.lunarEvent.findFirst({
        where: { id: input.id, userId },
      });

      if (!existingEvent) {
        throw new Error("Event not found or access denied");
      }

      await ctx.db.lunarEvent.delete({
        where: { id: input.id },
      });

      return { success: true };
    }),

  /**
   * Get all events for the current user
   */
  getAll: protectedProcedure
    .input(
      z.object({
        includeInactive: z.boolean().default(false),
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const events = await ctx.db.lunarEvent.findMany({
        where: {
          userId,
          isActive: input.includeInactive ? undefined : true,
        },
        orderBy: [
          { lunarYear: "asc" },
          { lunarMonth: "asc" },
          { lunarDay: "asc" },
        ],
      });

      return events.map((event) => ({
        ...event,
        ...describeSavedDate(event),
      }));
    }),

  /**
   * Get events for a specific lunar month/year
   */
  getByLunarMonth: protectedProcedure
    .input(
      z.object({
        lunarYear: z.number().min(1900).max(2100),
        lunarMonth: z.number().min(1).max(12).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const whereClause = {
        userId,
        isActive: true,
        lunarYear: input.lunarYear,
        ...(input.lunarMonth && { lunarMonth: input.lunarMonth }),
      };

      const events = await ctx.db.lunarEvent.findMany({
        where: whereClause,
        orderBy: [{ lunarMonth: "asc" }, { lunarDay: "asc" }],
      });

      return events;
    }),

  /**
   * Get events for a specific date range (Gregorian)
   */
  getByDateRange: protectedProcedure
    .input(
      z.object({
        startDate: z.date(),
        endDate: z.date(),
        includeRecurring: z.boolean().default(true),
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const range = fromWireRange(input.startDate, input.endDate);
      if (!range) return [];

      const events = await ctx.db.lunarEvent.findMany({
        where: { userId, isActive: true },
      });

      return expandOccurrences(
        input.includeRecurring
          ? events
          : events.map((event) => ({ ...event, isRecurring: false })),
        range.from,
        range.to,
      );
    }),

  /**
   * Get upcoming events (next 30 days by default)
   */
  getUpcoming: protectedProcedure
    .input(
      z.object({
        days: z.number().min(1).max(365).default(30),
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const from = vietnamToday();
      const to = new Date(from);
      to.setDate(to.getDate() + input.days);

      const events = await ctx.db.lunarEvent.findMany({
        where: { userId, isActive: true },
      });

      return expandOccurrences(events, from, to);
    }),

  /**
   * Get a single event by ID
   */
  getById: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const event = await ctx.db.lunarEvent.findFirst({
        where: { id: input.id, userId },
      });

      if (!event) {
        throw new Error("Event not found or access denied");
      }

      return { ...event, ...describeSavedDate(event) };
    }),
});
