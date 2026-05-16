# SERIO — Project Documentation

SERIO is a fullstack Next.js app that helps users discover and generate authentic Ethiopian recipes. It supports:

- A public recipe catalog (seeded / curated recipes stored in DB)
- AI-generated recipes from user-provided ingredients (English + Amharic versions)
- Saving recipes to a personal cookbook
- Daily chef tips
- A simple “cooking streak” system based on user activity
- Bilingual UI (English `en`, Amharic `am`)

This document describes the project’s business logic, architecture, LLM usage, tech stack, and database schema, based on the current code.

## Tech Stack

- Web framework: Next.js 16 App Router (`app/`) with React 19
- Auth: NextAuth v5 beta (Google OAuth + credentials) (`lib/auth.ts`, `lib/auth.config.ts`, `app/api/auth/[...nextauth]/route.ts`)
- Database: PostgreSQL (commonly Neon in cloud setups; the app expects `DATABASE_URL`)
- ORM: Prisma v7 with driver adapter `@prisma/adapter-pg` (`lib/prisma.ts`, `prisma/schema/*`, `prisma/migrations/*`)
- Styling: Tailwind CSS v4 (see `postcss.config.mjs`, `app/globals.css`)
- Icons: `lucide-react`
- Crypto: Node `crypto` (AES-256-GCM) for encrypting user API keys (`lib/encryption.ts`)
- LLM Providers:
  - Google Gemini (REST) for primary generation (`lib/gemini.ts`)
  - OpenRouter (chat completions) fallback (`lib/openrouter.ts`)

## High-Level Architecture

The app is “fullstack” inside one Next.js project:

- UI routes live under `app/**/page.tsx`
- JSON API endpoints live under `app/api/**/route.ts`
- Shared services live under `lib/`
- Database models and migrations live under `prisma/`

### Runtime Boundaries (Important)

- Middleware runs in Edge Runtime: `middleware.ts` uses `lib/auth.config.ts` (edge-safe) and must not import Prisma/Node-only modules.
- API routes and Server Components run on the server, so they can use Prisma, Node crypto, and call LLM APIs.
- Client Components (files with `"use client"`) run in the browser and interact with API routes via `fetch()`.

### Request Flow (Typical)

1. Browser UI triggers a `fetch()` to an API route.
2. API route uses `auth()` (NextAuth) to identify the user if needed.
3. API route reads/writes Postgres via Prisma (`db` from `lib/prisma.ts`).
4. For AI generation, API route calls Gemini/OpenRouter and normalizes/persists the result.
5. API route returns JSON to the UI.

## Business Logic

### 1. Authentication & Authorization

Files:
- Auth core: `lib/auth.ts`
- Edge-safe config (middleware): `lib/auth.config.ts`
- NextAuth handler: `app/api/auth/[...nextauth]/route.ts`
- Registration endpoints: `app/api/auth/register/route.ts`, `app/api/signup/route.ts`

Auth methods:
- Google OAuth
- Credentials login (email + password). Passwords are stored hashed using `bcryptjs`.

Route protection:
- `middleware.ts` protects:
  - All pages under `/home/:path*` (redirects to `/login` if not authenticated)
  - All `/api/recipes/:path*` endpoints (returns JSON 401 for unauthenticated API calls)

Notes:
- Sessions are JWT strategy (see `lib/auth.ts` callbacks). The session includes `session.user.id`.

### 2. Recipe Catalog (Non-AI Recipes)

Catalog recipes are stored in the `Recipe` table with `generatedBy = null`.

Endpoints:
- `GET /api/recipes`
  - Filters by search query `q` and `difficulty`
  - Pagination via `page` + `limit`
  - Locale-aware response: if `NEXT_LOCALE=am`, includes `recipeAm` and returns Amharic fields when available
  - Only returns `generatedBy: null` (catalog-only)
  - File: `app/api/recipes/route.ts`

- `GET /api/recipes/search`
  - Debounced search used on the `/home` dashboard.
  - Search types: title / ingredient / all.
  - Locale-aware; catalog-only (`generatedBy: null`).
  - File: `app/api/recipes/search/route.ts`

- `GET /api/recipes/random?count=N`
  - Returns N random catalog recipes (N clamped to 1..10).
  - Locale-aware.
  - File: `app/api/recipes/random/route.ts`

- `GET /api/recipes/:id`
  - Returns recipe detail shape including steps + nutrition.
  - Locale-aware (uses `recipeAm` when locale is Amharic).
  - If the user is authenticated, also returns `isSaved`.
  - File: `app/api/recipes/[id]/route.ts`

### 3. AI Recipe Generation (Pantry -> Recipe)

User story:
- User enters pantry ingredients + preferences (vegan/spicy).
- App generates exactly one “traditional Ethiopian dish”.
- Result is saved as a cached recipe in DB (and Amharic version is stored too).

UI:
- `components/home/RecipeGenerator.tsx` calls `POST /api/recipes/generate`.

Endpoint:
- `POST /api/recipes/generate` (`app/api/recipes/generate/route.ts`)

Flow inside the endpoint:
1. Auth: reads `session = await auth()`.
2. Resolve a Gemini API key:
   - Looks up the user’s encrypted `geminiApiKey` in DB and decrypts it (`lib/encryption.ts`).
   - If no key is available, returns `403` with a friendly `no_api_key` payload.
3. Validate input:
   - `ingredients` must be a non-empty array of strings.
   - Sanitizes ingredients (trim/lowercase) and caps at 20.
4. DB cache check (similarity search):
   - Queries candidate recipes whose `ingredients` array overlaps (`hasSome`) with the requested ingredients.
   - Computes a Jaccard-style similarity in code (`intersection / union`).
   - If similarity ≥ 0.5 and preferences match, returns cached recipe with `hitType: "similarity_cache"`.
   - Note: candidates are not restricted to catalog-only rows; the current implementation can match against any stored recipes (including previously AI-generated ones).
5. Generate via Gemini (primary):
   - Calls `generateEthiopianRecipe()` from `lib/gemini.ts`, passing the resolved user key.
   - If Gemini errors look like invalid/expired key, returns `403 invalid_api_key`.
6. OpenRouter fallback (secondary):
   - If Gemini fails for other reasons, attempts `lib/openrouter.ts`.
   - For rate-limit/quota-like errors, returns `429`.
7. Persist generated recipe to DB (best-effort):
   - Creates a `Recipe` row with:
     - `recipeData` (JSON blob of the generated recipe)
     - `nutritionalFacts` (JSONB)
     - `ingredients` (string array used for faster searching/caching)
     - `generatedBy` set to the current user id (nullable)
     - Derived `difficulty`, `prepTime`, `cookTime`, `servings`
   - Upserts `RecipeAm` using `generatedRecipe.amharicVersion`.
   - If DB write fails, it still returns the generated recipe payload to the client.

### 4. Cookbook (Saved Recipes)

User story:
- A signed-in user can save a recipe to their cookbook and view/remove saved items.

Endpoints:
- `POST /api/recipes/save` (`app/api/recipes/save/route.ts`)
  - Inserts into `SavedRecipe` (unique per user+recipe).
  - Returns `409` if already saved.

- `GET /api/recipes/saved` (`app/api/recipes/saved/route.ts`)
  - Returns the current user’s saved recipes, locale-aware.

- `DELETE /api/recipes/saved?recipeId=123` (`app/api/recipes/saved/route.ts`)
  - Removes the saved pivot row.

UI:
- Cookbook page: `app/home/cookbook/page.tsx`
- Catalog page: `app/home/recipes/page.tsx`
- Recipe detail page: `app/home/recipes/[id]/page.tsx`

Note:
- Saved recipes can be either catalog recipes (`generatedBy = null`) or AI-generated cached recipes (where `generatedBy` is set). The “catalog browsing” endpoints intentionally show only catalog recipes, while cookbook endpoints show whatever the user saved.

### 5. Daily Chef Tip

Endpoint:
- `GET /api/tips/daily` (`app/api/tips/daily/route.ts`)

Behavior:
- Chooses a deterministic “daily” tip by day-of-year:
  - `skip = dayOfYear % tipCount`
  - Returns `ChefTip` row (or `null` if none exist).

DB:
- `ChefTip` model in `prisma/schema/gamification.prisma`

### 6. Activity Logging & Streaks

Endpoints:
- `POST /api/activity` (`app/api/activity/route.ts`)
  - Authenticated only.
  - Writes an `ActivityLog` row for today (date normalized to midnight UTC).
  - Designed to be non-blocking; failures are swallowed.

- `GET /api/streak` (`app/api/streak/route.ts`)
  - For authenticated users: reads last ~90 days of `ActivityLog` dates and counts consecutive days.
  - For unauthenticated users: returns `{ streak: 0, todayActive: false }`.

UI:
- Widget: `components/home/CookingStreak.tsx` calls `GET /api/streak`.

Note:
- The backend supports logging action types like `"search" | "generate" | "save"`, but the current UI calls to `POST /api/activity` should be verified/added as needed (search the codebase for `/api/activity` usage).

### 7. Account Management (Gemini Key + Deletion)

Gemini API key storage:
- Endpoint: `GET/POST/DELETE /api/account/api-key` (`app/api/account/api-key/route.ts`)
  - Stores user’s Gemini key encrypted in `User.geminiApiKey`.
  - Encryption: AES-256-GCM, key derived from `AUTH_SECRET` using SHA-256 (`lib/encryption.ts`).
  - Basic validation: key must start with `"AIza"`.

Account deletion:
- Endpoint: `DELETE /api/account` (`app/api/account/route.ts`)
  - Deletes the `User` row.
  - Related records are removed via DB `onDelete: Cascade` relations (sessions, accounts, saved recipes, activity logs).

UI:
- `/home/account`: `app/home/account/*` (client UI in `AccountClient.tsx`)

## LLM Usage (How Generation Works)

Primary generator: `lib/gemini.ts`

- Calls Gemini REST endpoint:
  - `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`
- Uses `generationConfig.responseMimeType = "application/json"` plus `generationConfig.responseSchema` to force parseable JSON.
- The prompt is “Ethiopia-first” and constrained:
  - Requires a traditional Ethiopian dish
  - Constrains `category`, `region`, and `spiceLevel` to controlled sets
  - Requires `steps` count and an optional `tip`
  - Requires `nutritionalFacts`
  - Requires a complete Amharic translation in `amharicVersion` (stored separately in DB)

Fallback generator: `lib/openrouter.ts`

- Calls OpenRouter chat completions endpoint:
  - `https://openrouter.ai/api/v1/chat/completions`
- Uses `response_format: { type: "json_object" }` and a JSON schema description embedded in the prompt.
- Uses `process.env.OPENROUTER_API_KEY` and sets `HTTP-Referer` and `X-Title` headers (needed for certain free models).

Where the LLM is invoked:
- `app/api/recipes/generate/route.ts`

Operational note:
- AI output is treated as untrusted input. This repo currently relies on schema-constrained generation + JSON parsing.
- The generated recipe is persisted as JSONB (`recipeData`, `nutritionalFacts`) plus denormalized `ingredients[]` for search/caching.

## Internationalization (i18n)

Locales:
- `en` (English)
- `am` (Amharic)

Implementation:
- Client-side context: `lib/i18n/I18nContext.tsx` (reads/sets `NEXT_LOCALE` cookie)
- Translation dictionary: `lib/i18n/translations.ts`
- Server components read locale from cookies (`cookies().get("NEXT_LOCALE")`)

Locale-aware data:
- Recipe APIs include Amharic data by joining `RecipeAm` if locale is `am`:
  - `GET /api/recipes`
  - `GET /api/recipes/search`
  - `GET /api/recipes/random`
  - `GET /api/recipes/saved`
  - `GET /api/recipes/:id`

## Database Schema (Prisma Models)

Prisma is configured to use a schema folder (`previewFeatures = ["prismaSchemaFolder"]`), so models are split across files in `prisma/schema/`.

### Connection & Client

- Runtime DB client: `lib/prisma.ts`
  - Uses `PrismaPg` adapter with `process.env.DATABASE_URL`.

### Core Models

Source files:
- Auth: `prisma/schema/auth.prisma`
- Recipes: `prisma/schema/recipe.prisma`
- Tips + activity: `prisma/schema/gamification.prisma`
- Prisma base config: `prisma/schema/schema.prisma`

#### `User`

From `prisma/schema/auth.prisma`:
- `id` (cuid, PK)
- `name`, `email` (unique), `image`
- `password` (nullable; OAuth users can have no password)
- `geminiApiKey` (nullable; encrypted string)
- Relations:
  - `accounts[]`, `sessions[]` (NextAuth)
  - `savedRecipes[]` (SavedRecipe pivot)
  - `activityLogs[]` (ActivityLog)
  - `generatedRecipes[]` (Recipe, relation `"RecipeGeneratedBy"`)
  - `generatedRecipesAm[]` (RecipeAm, relation `"RecipeAmGeneratedBy"`)

#### NextAuth Tables: `Account`, `Session`, `VerificationToken`

Standard NextAuth + Prisma adapter models (see `prisma/schema/auth.prisma`).

#### `Recipe` (English / primary record)

From `prisma/schema/recipe.prisma`:
- `id` (Int autoincrement, PK)
- `name` (recipe title)
- `difficulty` (nullable string)
- `prepTime`, `cookTime`, `servings` (nullable strings; derived for display)
- `recipeData` (JSONB, required) full generated/curated payload
- `nutritionalFacts` (JSONB, nullable; duplicated for convenience)
- `ingredients` (string array, default empty) used for fast querying and similarity caching
- `generatedBy` (nullable string) user id if AI-generated; `null` means catalog recipe
- `createdAt`, `updatedAt`
- Relations:
  - `recipeAm?` (optional 1:1 Amharic mirror)
  - `savedBy[]` (SavedRecipe pivot)
  - `generatedByUser?` (User, `onDelete: SetNull`)

#### `RecipeAm` (Amharic mirror)

From `prisma/schema/recipe.prisma`:
- Has its own `id` plus `recipeId` (unique) linking to `Recipe.id`
- Stores Amharic `name`, `recipeData` (JSONB), `ingredients[]`, `nutritionalFacts`, derived fields
- `generatedBy` + `generatedByUser?` similar to `Recipe`
- Table is mapped to `recipes_am`

Why `RecipeAm` exists:
- Avoids mixing languages inside the same JSON blob and lets APIs respond with locale-appropriate fields without rewriting/translating on the fly.

#### `SavedRecipe` (Cookbook pivot)

From `prisma/schema/recipe.prisma`:
- `id` (cuid, PK)
- `userId`, `recipeId`
- Unique constraint: `@@unique([userId, recipeId])`
- Mapped to table `saved_recipes`

#### `ChefTip`

From `prisma/schema/gamification.prisma`:
- `id` (Int autoincrement, PK)
- `tip` (Text)
- `author` (optional)
- `createdAt`
- Mapped to `chef_tips`

#### `ActivityLog`

From `prisma/schema/gamification.prisma`:
- `id` (cuid, PK)
- `userId`
- `date` (Date only)
- `action` (string; e.g. `"search"`, `"generate"`, `"save"`)
- `createdAt`
- Mapped to `activity_logs`

### Migrations

SQL migrations live in `prisma/migrations/*/migration.sql`. They represent the evolution of the schema, including:
- Initial schema
- Auth schema additions (NextAuth tables)
- Recipe schema additions, gamification models, Amharic recipe mirror
- Adding `generatedBy` to distinguish catalog vs AI-generated recipes

## Environment Variables

Common variables implied by the code:

- `DATABASE_URL` (required): Postgres connection string used by Prisma runtime and CLI.
- `AUTH_SECRET` (required): NextAuth secret and also used to derive the AES encryption key for `User.geminiApiKey`.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (required if using Google OAuth).
- `OPENROUTER_API_KEY` (required if OpenRouter fallback is enabled/used).
- User-provided Gemini API keys are stored per-user in DB; the server does not currently fall back to a global `GEMINI_API_KEY` (the code has a commented fallback).

## Key Folders / Files

- `app/`: Next.js routes (pages + API route handlers)
- `components/`: reusable UI components
- `lib/`: services (auth, Prisma client, encryption, LLM calls, i18n)
- `prisma/schema/`: Prisma model definitions (split by domain)
- `prisma/migrations/`: generated SQL migrations
- `context/`: internal documentation (architecture/design/prisma primers)
