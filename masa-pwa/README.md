# Masa PWA

Aplicație PWA în limba română pentru stoc alimentar, rețete, planificarea meselor și lista de cumpărături.

## Rulare
```bash
cd masa-pwa
npm install
npm run dev
```

## Build
```bash
npm run build
npm run preview
```

## Starea curentă
Interfața inițială și fluxul demonstrativ sunt funcționale local în browser, cu persistență locală. Calculul ingredientelor lipsă este determinist; prepararea unei rețete scade cantitățile din stoc.

Schema SQL pentru spațiul familial, membrii familiei, stoc, rețete, plan și cumpărături se află în `supabase/schema.sql`. Funcția server AI se află în `supabase/functions/ai-assistant`.

**Important:** această ramură nu este încă conectată la un proiect Supabase real. Autentificarea, sincronizarea familială și AI-ul necesită configurarea Supabase, publicarea funcției Edge și setarea secretului `OPENAI_API_KEY`. Cheia AI nu trebuie pusă în frontend.
