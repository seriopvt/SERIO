-- Create missing analytics tables referenced by Prisma schema

-- feedbacks
CREATE TABLE IF NOT EXISTS "feedbacks" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "context" VARCHAR(50) NOT NULL,
    "message" TEXT NOT NULL,
    "rating" SMALLINT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),

    CONSTRAINT "feedbacks_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "feedbacks_created_at_idx" ON "feedbacks" ("created_at");
CREATE INDEX IF NOT EXISTS "feedbacks_context_created_at_idx" ON "feedbacks" ("context", "created_at");
CREATE INDEX IF NOT EXISTS "feedbacks_user_id_created_at_idx" ON "feedbacks" ("user_id", "created_at");

ALTER TABLE "feedbacks"
  DROP CONSTRAINT IF EXISTS "feedbacks_user_id_fkey";
ALTER TABLE "feedbacks"
  ADD CONSTRAINT "feedbacks_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- usage_events
CREATE TABLE IF NOT EXISTS "usage_events" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "event_type" VARCHAR(80) NOT NULL,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),

    CONSTRAINT "usage_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "usage_events_created_at_idx" ON "usage_events" ("created_at");
CREATE INDEX IF NOT EXISTS "usage_events_event_type_created_at_idx" ON "usage_events" ("event_type", "created_at");
CREATE INDEX IF NOT EXISTS "usage_events_user_id_created_at_idx" ON "usage_events" ("user_id", "created_at");

ALTER TABLE "usage_events"
  DROP CONSTRAINT IF EXISTS "usage_events_user_id_fkey";
ALTER TABLE "usage_events"
  ADD CONSTRAINT "usage_events_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- app_sessions
CREATE TABLE IF NOT EXISTS "app_sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),

    CONSTRAINT "app_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "app_sessions_user_id_key" ON "app_sessions" ("user_id");
CREATE INDEX IF NOT EXISTS "app_sessions_expires_at_idx" ON "app_sessions" ("expires_at");
CREATE INDEX IF NOT EXISTS "app_sessions_revoked_at_idx" ON "app_sessions" ("revoked_at");

ALTER TABLE "app_sessions"
  DROP CONSTRAINT IF EXISTS "app_sessions_user_id_fkey";
ALTER TABLE "app_sessions"
  ADD CONSTRAINT "app_sessions_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

