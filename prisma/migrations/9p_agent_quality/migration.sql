-- Call grading and call details per call; the standard test calls per receptionist and their latest run.
ALTER TABLE "CallLog" ADD COLUMN "grades" TEXT;
ALTER TABLE "CallLog" ADD COLUMN "details" TEXT;
ALTER TABLE "Receptionist" ADD COLUMN "elevenLabsTestIds" TEXT NOT NULL DEFAULT '{}';
ALTER TABLE "Receptionist" ADD COLUMN "testRun" TEXT;
