import * as webpush from "web-push";
import { db } from "@/server/db";
import {
  gregorianToLunar,
  formatLunarDate,
  getVietnameseHoliday,
} from "@/lib/lunar-calendar";
import {
  daysBetween,
  nextOccurrence,
  vietnamToday,
  type LunarEventDate,
} from "@/lib/event-occurrences";
import type { NotificationPreference } from "@prisma/client";

// Initialize web-push with VAPID keys
function initializeWebPush() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  let subject = process.env.VAPID_SUBJECT;

  if (!publicKey) {
    console.error("[WEBPUSH] VAPID_PUBLIC_KEY is not set");
    return false;
  }
  if (!privateKey) {
    console.error("[WEBPUSH] VAPID_PRIVATE_KEY is not set");
    return false;
  }

  // Use default subject if not provided
  if (!subject) {
    subject = "mailto:admin@am-lich.app";
    console.log("[WEBPUSH] Using default VAPID_SUBJECT");
  }

  // Auto-add mailto: prefix if subject looks like an email address
  if (
    subject.includes("@") &&
    !subject.startsWith("mailto:") &&
    !subject.startsWith("http")
  ) {
    subject = `mailto:${subject}`;
    console.log("[WEBPUSH] Auto-added mailto: prefix to VAPID_SUBJECT");
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    console.log("[WEBPUSH] VAPID keys initialized successfully");
    return true;
  } catch (error) {
    console.error("[WEBPUSH] Failed to initialize VAPID keys:", error);
    return false;
  }
}

const isWebPushInitialized = initializeWebPush();

export interface PushNotificationPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  url?: string;
  eventId?: string;
  requireInteraction?: boolean;
}

export interface NotificationItem {
  title: string;
  body: string;
  eventId?: string;
  eventType: "personal" | "shared" | "system" | "ancestor";
  url: string;
  /** Notifications sharing a tag replace each other on the device. */
  tag: string;
}

/**
 * Send a push notification to a subscription
 */
export async function sendPushNotification(
  subscription: webpush.PushSubscription,
  payload: PushNotificationPayload,
): Promise<{ success: boolean; error?: string; expired?: boolean }> {
  if (!isWebPushInitialized) {
    return {
      success: false,
      error: "WebPush not initialized. Check VAPID keys configuration.",
    };
  }

  try {
    const notificationPayload = JSON.stringify({
      title: payload.title,
      body: payload.body,
      icon: payload.icon ?? "/icon-192x192.png",
      badge: payload.badge ?? "/badge-72x72.png",
      tag: payload.tag ?? "lunar-event",
      requireInteraction: payload.requireInteraction ?? true,
      data: {
        url: payload.url ?? "/",
        eventId: payload.eventId,
      },
    });

    await webpush.sendNotification(subscription, notificationPayload);
    return { success: true };
  } catch (error) {
    console.error("Error sending push notification:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
      // The push service answers 404/410 once a device has unsubscribed
      expired:
        error instanceof webpush.WebPushError &&
        (error.statusCode === 404 || error.statusCode === 410),
    };
  }
}

type ReminderEvent = LunarEventDate & {
  title: string;
  eventType: string;
  ancestorName: string | null;
  ancestorPrecall: string | null;
  reminderDays: number;
  remindOnDay: boolean;
};

/** Wording of today's reminder for an event, or null when none is due. */
function getDueReminder(event: ReminderEvent, today: Date) {
  const next = nextOccurrence(event, today);
  if (!next) return null;

  const daysUntil = daysBetween(today, next.date);
  const isDue =
    daysUntil === 0 ? event.remindOnDay : daysUntil === event.reminderDays;
  if (!isDue) return null;

  const when =
    daysUntil === 0
      ? "Hôm nay"
      : daysUntil === 1
        ? "Ngày mai"
        : `Còn ${daysUntil} ngày`;

  return {
    title:
      event.eventType === "ancestor_worship" &&
      event.ancestorPrecall &&
      event.ancestorName
        ? `Giỗ ${event.ancestorPrecall} ${event.ancestorName}`
        : event.title,
    body: `${when} (${formatLunarDate(gregorianToLunar(next.date))})`,
  };
}

/**
 * Get all notifications for a user based on their preferences
 * @param today - Calendar date in Vietnam, as local midnight
 */
export async function getNotificationsForUser(
  userId: string,
  preferences: Pick<
    NotificationPreference,
    "personalEvents" | "sharedEvents" | "systemEvents" | "ancestorWorshipEvents"
  >,
  today: Date = vietnamToday(),
): Promise<NotificationItem[]> {
  const notifications: NotificationItem[] = [];

  // 1. The user's own events: giỗ and other events have separate switches
  if (preferences.personalEvents || preferences.ancestorWorshipEvents) {
    const events = await db.lunarEvent.findMany({
      where: { userId, isActive: true },
    });

    for (const event of events) {
      const isAncestor = event.eventType === "ancestor_worship";
      if (
        isAncestor
          ? !preferences.ancestorWorshipEvents
          : !preferences.personalEvents
      ) {
        continue;
      }

      const reminder = getDueReminder(event, today);
      if (reminder) {
        notifications.push({
          title: `${isAncestor ? "🙏" : "📅"} ${reminder.title}`,
          body: reminder.body,
          eventId: event.id,
          eventType: isAncestor ? "ancestor" : "personal",
          url: "/events",
          tag: `event-${event.id}`,
        });
      }
    }
  }

  // 2. Shared events
  if (preferences.sharedEvents) {
    const acceptedShares = await db.eventShare.findMany({
      where: { status: "ACCEPTED", recipientId: userId },
      include: { owner: { select: { name: true } } },
    });

    if (acceptedShares.length > 0) {
      const ownerNames = new Map(
        acceptedShares.map((share) => [share.ownerId, share.owner.name]),
      );
      const sharedEvents = await db.lunarEvent.findMany({
        where: { userId: { in: [...ownerNames.keys()] }, isActive: true },
      });

      for (const event of sharedEvents) {
        if (
          event.eventType === "ancestor_worship" &&
          !preferences.ancestorWorshipEvents
        ) {
          continue;
        }

        const reminder = getDueReminder(event, today);
        if (reminder) {
          notifications.push({
            title: `🤝 ${reminder.title}`,
            body: `Từ ${ownerNames.get(event.userId) ?? "người chia sẻ"}: ${reminder.body}`,
            eventId: event.id,
            eventType: "shared",
            url: "/events/shared",
            tag: `event-${event.id}`,
          });
        }
      }
    }
  }

  // 3. System events (Mồng 1, Rằm, holidays)
  if (preferences.systemEvents) {
    notifications.push(...getSystemEventNotifications(today));
  }

  return notifications;
}

/**
 * Announce tomorrow's Mồng 1, Rằm or holiday
 */
function getSystemEventNotifications(today: Date): NotificationItem[] {
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const lunar = gregorianToLunar(tomorrow);
  const holiday = getVietnameseHoliday(
    lunar.month,
    lunar.day,
    tomorrow,
    lunar.isLeapMonth,
  );
  const month = `tháng ${lunar.month}${lunar.isLeapMonth ? " nhuận" : ""}`;
  const base = { eventType: "system" as const, url: "/", tag: "system-event" };

  if (holiday) {
    return [
      {
        ...base,
        title: `🎉 ${holiday}`,
        body: `Ngày mai là ${holiday} (${lunar.dayName} ${month} Âm lịch)`,
      },
    ];
  }
  if (lunar.day === 1) {
    return [
      {
        ...base,
        title: "🌑 Mồng 1 sắp tới",
        body: `Ngày mai là Mồng 1 ${month} Âm lịch`,
      },
    ];
  }
  if (lunar.day === 15) {
    return [
      {
        ...base,
        title: "🌕 Rằm sắp tới",
        body: `Ngày mai là Rằm ${month} Âm lịch`,
      },
    ];
  }
  return [];
}

/**
 * Process notifications for all enabled users
 * Simplified version: processes all users with enabled notifications and push subscriptions
 * regardless of notification time. Only skips users who were already notified today.
 * @param force - If true, bypass the lastNotifiedAt check (for testing)
 */
export async function processScheduledNotifications(force = false): Promise<{
  processed: number;
  notificationsSent: number;
  errors: number;
}> {
  const today = vietnamToday();
  // The instant that day began in Vietnam (UTC+7)
  const startOfToday = new Date(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), -7),
  );

  // Build where clause based on force mode
  const whereClause: {
    enabled: true;
    OR?: [
      { lastNotifiedAt: null },
      {
        lastNotifiedAt: {
          lt: Date;
        };
      },
    ];
  } = {
    enabled: true,
  };

  // Only filter by lastNotifiedAt if not in force mode
  if (!force) {
    whereClause.OR = [
      { lastNotifiedAt: null },
      {
        lastNotifiedAt: {
          lt: startOfToday,
        },
      },
    ];
  }

  // Get all enabled users who haven't been notified today (or all enabled users if force mode)
  const users = await db.notificationPreference.findMany({
    where: whereClause,
    include: {
      user: {
        include: {
          pushSubscriptions: true,
        },
      },
    },
  });

  console.log(`[CRON] Found ${users.length} users to process`);

  let notificationsSent = 0;
  let errors = 0;

  for (const pref of users) {
    const devices = pref.user.pushSubscriptions;
    if (devices.length === 0) {
      console.log(
        `[CRON] User ${pref.userId} has no push subscription, skipping`,
      );
      continue;
    }

    try {
      const notifications = await getNotificationsForUser(
        pref.userId,
        pref,
        today,
      );

      console.log(
        `[CRON] User ${pref.userId}: found ${notifications.length} notifications`,
      );

      for (const notification of notifications) {
        const results = await Promise.all(
          devices.map(async (device) => ({
            device,
            ...(await sendPushNotification(
              {
                endpoint: device.endpoint,
                keys: { p256dh: device.p256dh, auth: device.auth },
              },
              {
                title: notification.title,
                body: notification.body,
                eventId: notification.eventId,
                url: notification.url,
                tag: notification.tag,
              },
            )),
          })),
        );

        for (const { device, expired } of results) {
          if (!expired) continue;
          await db.pushSubscription.deleteMany({ where: { id: device.id } });
          devices.splice(devices.indexOf(device), 1);
        }

        // Reaching any device counts as delivered
        const result = {
          success: results.some((r) => r.success),
          error: results.find((r) => r.error)?.error,
        };

        // Log the notification
        await db.notificationLog.create({
          data: {
            userId: pref.userId,
            eventId: notification.eventId,
            eventType: notification.eventType,
            title: notification.title,
            body: notification.body,
            success: result.success,
            error: result.success ? null : (result.error ?? null),
          },
        });

        if (result.success) {
          notificationsSent++;
        } else {
          errors++;
        }
      }

      // Update badge count
      const unreadCount = await db.notificationLog.count({
        where: {
          userId: pref.userId,
          isRead: false,
        },
      });

      await db.notificationPreference.update({
        where: { userId: pref.userId },
        data: {
          lastNotifiedAt: new Date(),
          badgeCount: unreadCount,
        },
      });
    } catch (error) {
      console.error(
        `[CRON] Error processing notifications for user ${pref.userId}:`,
        error,
      );
      errors++;
    }
  }

  return {
    processed: users.length,
    notificationsSent,
    errors,
  };
}

/**
 * Clear badge count for a user
 */
export async function clearBadgeCount(userId: string): Promise<void> {
  await db.notificationPreference.update({
    where: { userId },
    data: { badgeCount: 0 },
  });

  await db.notificationLog.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
}
