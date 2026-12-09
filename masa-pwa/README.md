# Masa PWA

Aplicație PWA în limba română pentru administrarea stocului alimentar, rețetelor, planificării meselor și cumpărăturilor.

## Rulare
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
npm run preview
```

## Starea acestei ramuri
Aceasta este o versiune inițială de interfață funcțională, cu date demonstrative persistate local în browser. Calculul ingredientelor lipsă este determinist. Planurile pot fi marcate ca gătite, iar cantitățile disponibile sunt scăzute.

Integrarea Supabase pentru autentificare, sincronizare familială și funcția AI este următorul pas de implementare. Nu configura chei secrete în frontend. Cheia furnizorului AI trebuie păstrată exclusiv într-o funcție server.

## Instalare PWA
Publică build-ul pe HTTPS, apoi în Safari pe iPhone folosește Share → Add to Home Screen.
