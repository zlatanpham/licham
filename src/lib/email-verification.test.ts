import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendVerificationEmail: send }));
vi.mock("@/env.js", () => ({ env: { NEXTAUTH_URL: "https://app.test" } }));

import {
  confirmEmailVerification,
  requestEmailVerification,
} from "./email-verification";

type Row = { identifier: string; token: string; expires: Date };

describe("email verification", () => {
  let rows: Row[];
  const updateMany = vi.fn();
  const db = {
    user: { updateMany },
    verificationToken: {
      findFirst: async ({ where }: { where: { expires: { gt: Date } } }) =>
        rows.find((r) => r.expires > where.expires.gt) ?? null,
      findUnique: async ({ where }: { where: { token: string } }) =>
        rows.find((r) => r.token === where.token) ?? null,
      create: async ({ data }: { data: Row }) => void rows.push(data),
      deleteMany: async () => void (rows = []),
    },
  } as unknown as PrismaClient;
  const sentToken = () =>
    new URL(send.mock.calls.at(-1)![1] as string).searchParams.get("token")!;

  beforeEach(() => {
    rows = [];
    vi.clearAllMocks();
    send.mockResolvedValue({ success: true });
  });

  it("verifies the address once, storing only a hash of the token", async () => {
    await requestEmailVerification(db, "a@b.c");
    const token = sentToken();
    expect(rows[0]!.token).not.toBe(token);

    expect(await confirmEmailVerification(db, "wrong")).toBe(false);
    expect(updateMany).not.toHaveBeenCalled();
    expect(await confirmEmailVerification(db, token)).toBe(true);
    expect(updateMany.mock.calls[0]![0]).toMatchObject({
      where: { email: "a@b.c" },
    });
    expect(await confirmEmailVerification(db, token)).toBe(false);
  });

  it("rejects an expired link", async () => {
    await requestEmailVerification(db, "a@b.c");
    rows[0]!.expires = new Date(Date.now() - 1);
    expect(await confirmEmailVerification(db, sentToken())).toBe(false);
  });

  it("limits resends, but allows a retry when sending failed", async () => {
    send.mockResolvedValueOnce({ success: false });
    expect(await requestEmailVerification(db, "a@b.c")).toMatchObject({
      reason: "email_failed",
    });
    expect((await requestEmailVerification(db, "a@b.c")).sent).toBe(true);
    expect(await requestEmailVerification(db, "a@b.c")).toMatchObject({
      reason: "cooldown",
    });
  });
});
