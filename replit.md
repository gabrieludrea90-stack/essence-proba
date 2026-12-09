# Pantrywise

A mobile-first meal planner, baby feeding organizer (6–24 months), lot-level pantry and expiry tracker, and automatic grocery list web app for busy college students and families, with AI-powered meal suggestions and full English / Romanian bilingual support.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/meal-planner run dev` — run the Pantrywise web app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` (PostgreSQL), `AI_INTEGRATIONS_OPENAI_BASE_URL`, `AI_INTEGRATIONS_OPENAI_API_KEY`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS v4, Radix UI / shadcn-ui, TanStack React Query, Wouter
- API: Express 5, OpenAI SDK via Replit AI Integrations (`gpt-6.1-sol`)
- DB: PostgreSQL + Drizzle ORM
- Validation & Codegen: Zod (`zod/v4`), Orval from `lib/api-spec/openapi.yaml`

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for all API contracts
- `lib/db/src/schema/pantrywise.ts` — PostgreSQL Drizzle tables (settings, members, baby allergens, pantry products, inventory lots, meal plan entries, grocery items)
- `artifacts/api-server/src/routes/` — Express route handlers (`dashboard.ts`, `settings.ts`, `members.ts`, `pantry.ts`, `meals.ts`, `grocery.ts`)
- `artifacts/api-server/src/lib/` — AI client (`aiClient.ts`), FIFO/expiry/safety helpers (`pantryHelpers.ts`), idempotent starter seed (`seed.ts`)
- `artifacts/meal-planner/src/` — Mobile-first React app with `lib/i18n.ts` (EN/RO), 5-tab navigation, and 6 routes (`/`, `/menu`, `/pantry`, `/pantry/:id`, `/grocery`, `/household`)

## Architecture decisions

- OpenAPI-first contract drives both Express Zod validation (`@workspace/api-zod`) and React Query hooks (`@workspace/api-client-react`).
- Lot-level FIFO tracking computes dynamic lot status (`fresh`, `expiring_soon`, `expired`) from `expiresAt` and remaining quantity while preserving `consumed` and `discarded` states for waste analytics.
- AI weekly menu generation and interactive AI kitchen suggestions use Replit AI Integrations (`gpt-6.1-sol`) aware of household profiles, baby age/safety rules, expiring lots, and the active language (`en` or `ro`), with deterministic fallback if unavailable.
- Bilingual support (`en` / `ro`) is persisted in `household_settings.language` and drives both the UI dictionary and AI response language.

## User preferences

- Romanian language toggle in Settings (and quick header toggle) for household members who prefer Romanian.
- AI-powered meal and expiring-food suggestions are a core priority.
