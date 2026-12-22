import { beforeEach, describe, expect, it, vi } from "vitest";

const { db, sendNotification, WebPushError } = vi.hoisted(() => {
  process.env.VAPID_PUBLIC_KEY = "public";
  process.env.VAPID_PRIVATE_KEY = "private";
  class WebPushError extends Error {
    constructor(public statusCode: number) {
      super(`status ${statusCode}`);
    }
  }
  return {
    WebPushError,
    sendNotification: vi.fn(),
    db: {
      lunarEvent: { findMany: vi.fn() },
      eventShare: { findMany: vi.fn() },
      notificationPreference: { findMany: vi.fn(), update: vi.fn() },
      notificationLog: { create: vi.fn(), count: vi.fn() },
      pushSubscription: { deleteMany: vi.fn() },
    },
  };
});

vi.mock("@/server/db", () => ({ db }));
vi.mock("web-push", () => {
  const webpush = { setVapidDetails: vi.fn(), sendNotification, WebPushError };
  return { ...webpush, default: webpush };
});

import {
  getNotificationsForUser,
  processScheduledNotifications,
} from "./notifications";

const OFF = {
  personalEvents: false,
  sharedEvents: false,
  systemEvents: false,
  ancestorWorshipEvents: false,
};

const gio = (overrides = {}) => ({
  id: "gio",
  userId: "owner",
  title: "Giỗ",
  lunarYear: 2015,
  lunarMonth: 3,
  lunarDay: 10,
  isLeapMonth: false,
  isRecurring: true,
  isActive: true,
  reminderDays: 3,
  remindOnDay: true,
  eventType: "ancestor_worship",
  ancestorName: "Văn A",
  ancestorPrecall: "ông",
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  db.lunarEvent.findMany.mockResolvedValue([]);
  db.eventShare.findMany.mockResolvedValue([]);
  db.notificationLog.count.mockResolvedValue(1);
  sendNotification.mockResolvedValue({});
});

describe("event reminders", () => {
  const prefs = { ...OFF, ancestorWorshipEvents: true };
  // 10/3 âm lịch 2027 is 16/4/2027
  const on = (day: number) => new Date(2027, 3, day);

  it("reminds about a yearly giỗ saved years ago, ahead and on the day", async () => {
    db.lunarEvent.findMany.mockResolvedValue([gio()]);
    const days: number[] = [];
    for (let day = 1; day <= 30; day++) {
      const sent = await getNotificationsForUser("u", prefs, on(day));
      if (sent.length > 0) days.push(day);
    }
    expect(days).toEqual([13, 16]);
  });

  it("skips the same-day reminder when it is turned off", async () => {
    db.lunarEvent.findMany.mockResolvedValue([gio({ remindOnDay: false })]);
    expect(await getNotificationsForUser("u", prefs, on(16))).toEqual([]);
  });

  it("respects the separate giỗ and personal switches", async () => {
    db.lunarEvent.findMany.mockResolvedValue([
      gio(),
      gio({ id: "birthday", eventType: "general", title: "Sinh nhật" }),
    ]);
    const idsWith = async (change: object) =>
      (await getNotificationsForUser("u", { ...OFF, ...change }, on(16))).map(
        (n) => n.eventId,
      );

    expect(await idsWith({ ancestorWorshipEvents: true })).toEqual(["gio"]);
    expect(await idsWith({ personalEvents: true })).toEqual(["birthday"]);
  });

  it("reminds about shared yearly events", async () => {
    db.eventShare.findMany.mockResolvedValue([
      { ownerId: "owner", owner: { name: "Mẹ" } },
    ]);
    db.lunarEvent.findMany
      .mockResolvedValueOnce([]) // the user's own events
      .mockResolvedValueOnce([gio()]);
    const [reminder] = await getNotificationsForUser(
      "u",
      { ...OFF, sharedEvents: true, ancestorWorshipEvents: true },
      on(13),
    );
    expect(reminder?.eventType).toBe("shared");
    expect(reminder?.body).toContain("Từ Mẹ: Còn 3 ngày");
  });
});

describe("system reminders", () => {
  it("covers every Mồng 1, Rằm and holiday across Tết", async () => {
    const sent: string[] = [];
    for (
      let day = new Date(2026, 11, 22);
      day <= new Date(2027, 1, 28);
      day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)
    ) {
      const items = await getNotificationsForUser(
        "u",
        { ...OFF, systemEvents: true },
        day,
      );
      for (const item of items) {
        sent.push(`${day.getDate()}/${day.getMonth() + 1} ${item.title}`);
      }
    }
    expect(sent).toEqual([
      "22/12 🌕 Rằm sắp tới",
      "31/12 🎉 Tết Dương lịch",
      "7/1 🌑 Mồng 1 sắp tới",
      "21/1 🌕 Rằm sắp tới",
      "29/1 🎉 Ông Công Ông Táo về trời",
      "5/2 🎉 Tết Nguyên Đán",
      "19/2 🎉 Tết Nguyên Tiêu",
    ]);
  });
});

describe("processScheduledNotifications", () => {
  it("sends to every device and forgets the ones that unsubscribed", async () => {
    vi.useFakeTimers({ now: new Date("2027-02-05T02:00:00Z") });
    try {
      const device = (id: string) => ({
        id,
        endpoint: id,
        p256dh: "p",
        auth: "a",
      });
      db.notificationPreference.findMany.mockResolvedValue([
        {
          ...OFF,
          systemEvents: true,
          userId: "u",
          user: { pushSubscriptions: [device("old-phone"), device("laptop")] },
        },
      ]);
      sendNotification.mockImplementation(
        async ({ endpoint }: { endpoint: string }) => {
          if (endpoint === "old-phone") throw new WebPushError(410);
        },
      );

      const result = await processScheduledNotifications();

      expect(result).toMatchObject({ notificationsSent: 1, errors: 0 });
      expect(sendNotification).toHaveBeenCalledTimes(2);
      expect(db.pushSubscription.deleteMany.mock.calls).toEqual([
        [{ where: { id: "old-phone" } }],
      ]);
    } finally {
      vi.useRealTimers();
    }
  });
});
