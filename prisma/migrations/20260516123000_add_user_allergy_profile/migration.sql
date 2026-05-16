-- Add User.allergyIngredients (TEXT[]), used for allergy profile warnings/prompts
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "allergyIngredients" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

