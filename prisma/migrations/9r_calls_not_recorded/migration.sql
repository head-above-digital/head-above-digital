-- Calls aren't recorded (only a transcript and summary are kept). Fix the starter knowledge entry that
-- said they were, wherever it still has the original wording, and mark those agents as needing a sync.
UPDATE "Receptionist" SET "syncStatus" = 'DIRTY'
WHERE "syncStatus" = 'SYNCED' AND "id" IN (
  SELECT "receptionistId" FROM "KnowledgeItem"
  WHERE "title" = 'Call recording' AND "content" = 'Calls are recorded so the team can follow up accurately and improve service.'
);

UPDATE "KnowledgeItem"
SET "content" = 'Calls aren''t recorded. We keep a written transcript and summary of the call so the team can follow up, not the audio, and voicemail audio is deleted once it''s transcribed.',
    "updatedBy" = 'system',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "title" = 'Call recording' AND "content" = 'Calls are recorded so the team can follow up accurately and improve service.';
