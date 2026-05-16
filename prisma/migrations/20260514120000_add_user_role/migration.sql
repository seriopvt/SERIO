-- Add missing User.role column (required by Prisma schema)
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "role" VARCHAR(20) NOT NULL DEFAULT 'USER';

