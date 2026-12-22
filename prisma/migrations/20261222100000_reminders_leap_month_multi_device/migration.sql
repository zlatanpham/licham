-- Leap-month events and same-day reminders
ALTER TABLE "LunarEvent" ADD COLUMN "isLeapMonth" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "LunarEvent" ADD COLUMN "remindOnDay" BOOLEAN NOT NULL DEFAULT true;

-- One subscription per device instead of one per user. A browser shared by
-- several accounts keeps only its most recent registration.
DELETE FROM "PushSubscription" a
USING "PushSubscription" b
WHERE a."endpoint" = b."endpoint"
  AND (a."updatedAt", a."id") < (b."updatedAt", b."id");
DROP INDEX "PushSubscription_userId_key";
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- Accounts created through Google (no password) already have a verified email
UPDATE "User" u
SET "emailVerified" = NOW()
WHERE u."emailVerified" IS NULL
  AND u."password" IS NULL
  AND EXISTS (
    SELECT 1 FROM "Account" a WHERE a."userId" = u."id" AND a."provider" = 'google'
  );
