-- When a client calendar last failed, so it can be retried instead of waiting for a reconnect.
ALTER TABLE "ClientCalendar" ADD COLUMN "lastErrorAt" TIMESTAMP(3);
