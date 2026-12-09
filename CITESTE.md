# Mâncare (Pantrywise)

Codul aplicației de mâncare publicate la https://gabrieludrea90-stack.github.io/essence-proba/pantrywise/

- Pornit din proiectul Replit „Pantrywise” (React, shadcn/Radix, Vaul, React Query, Orval, Zod, Express, Drizzle).
- Interfața: `artifacts/meal-planner` (ecranele Azi, Plan, Rețete, Alimente, Listă).
- Contractul API: `lib/api-spec/openapi.yaml`; după o schimbare: `pnpm --filter @workspace/api-spec run codegen`.
- Serverul: `artifacts/api-server/src` (rutele Replit + `routes/kitchen.ts` pentru jurnal, rețete, AI, adăugare rapidă).
- Pe Supabase serverul rulează ca funcția `pantrywise`: `supabase/pantrywise-function/build.mjs` îl împachetează; pachetul e pus în
  `pantrywise/server/index.js` pe ramura `main`, iar funcția îl importă la un commit fix.
- Tabelele sunt în schema `pantrywise` (SQL în `supabase/sql`). Intră doar membrii din `public.membri`.
- Construirea interfeței: `PORT=5173 BASE_PATH=/essence-proba/pantrywise/ npx vite build --config vite.config.ts` în `artifacts/meal-planner`.
