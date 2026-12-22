import crypto from "crypto";
import type { PrismaClient } from "@prisma/client";
import { env } from "@/env.js";
import { sendVerificationEmail } from "@/lib/email";

const LIFETIME_MS = 24 * 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

// Only the hash is stored, so a leaked table cannot be used to verify emails
const hashToken = (token: string) =>
  crypto.createHash("sha256").update(token).digest("hex");

type Db = Pick<PrismaClient, "verificationToken" | "user">;

/**
 * Email a verification link, replacing any earlier one.
 * Returns false when a link went out less than a minute ago.
 */
export async function requestEmailVerification(
  db: Db,
  email: string,
): Promise<{ sent: boolean; reason?: "cooldown" | "email_failed" }> {
  const recent = await db.verificationToken.findFirst({
    where: {
      identifier: email,
      expires: { gt: new Date(Date.now() + LIFETIME_MS - RESEND_COOLDOWN_MS) },
    },
  });
  if (recent) return { sent: false, reason: "cooldown" };

  const token = crypto.randomBytes(32).toString("hex");
  await db.verificationToken.deleteMany({ where: { identifier: email } });
  await db.verificationToken.create({
    data: {
      identifier: email,
      token: hashToken(token),
      expires: new Date(Date.now() + LIFETIME_MS),
    },
  });

  const { success } = await sendVerificationEmail(
    email,
    `${env.NEXTAUTH_URL}/verify-email?token=${token}`,
  );
  if (!success) {
    // Let the user retry straight away
    await db.verificationToken.deleteMany({ where: { identifier: email } });
    return { sent: false, reason: "email_failed" };
  }
  return { sent: true };
}

/** Consume a link's token. Returns false when it is unknown or expired. */
export async function confirmEmailVerification(
  db: Db,
  token: string,
): Promise<boolean> {
  const record = await db.verificationToken.findUnique({
    where: { token: hashToken(token) },
  });
  if (!record || record.expires < new Date()) return false;

  await db.user.updateMany({
    where: { email: record.identifier },
    data: { emailVerified: new Date() },
  });
  await db.verificationToken.deleteMany({
    where: { identifier: record.identifier },
  });
  return true;
}
