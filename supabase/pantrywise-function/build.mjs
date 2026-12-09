import { build } from "/home/claude/pw-src/node_modules/.pnpm/node_modules/esbuild/lib/main.js";
import path from "node:path";
const S = "/home/claude/pw-src";
const map = {
  "express": "/home/claude/pw-edge/express-shim.ts",
  "@workspace/db": "/home/claude/pw-edge/db.ts",
  "@workspace/api-zod": S + "/lib/api-zod/src/index.ts",
};
await build({
  entryPoints: ["/home/claude/pw-edge/main.ts"], bundle: true, format: "esm", platform: "neutral", target: "es2022",
  outfile: "/home/claude/pw-edge/dist/index.ts", mainFields: ["module", "main"], conditions: ["import", "default"],
  external: ["npm:*"], nodePaths: ["/home/claude/pw-src/artifacts/api-server/node_modules","/home/claude/pw-src/lib/db/node_modules","/home/claude/pw-src/lib/api-zod/node_modules"], logLevel: "warning", legalComments: "none", minify: true,
  banner: { js: "// Pantrywise API: bundled from the Replit source (routes, helpers, seed) for Supabase Edge Functions.\n// @ts-nocheck" },
  plugins: [{ name: "alias", setup(b) {
    b.onResolve({ filter: /^(express|@workspace\/db|@workspace\/api-zod)$/ }, a => ({ path: map[a.path] }));
    b.onResolve({ filter: /\/lib\/aiClient$/ }, () => ({ path: "/home/claude/pw-edge/ai-shim.ts" }));
    b.onResolve({ filter: /(^|\/)logger$/ }, () => ({ path: "/home/claude/pw-edge/logger-shim.ts" }));
    b.onResolve({ filter: /^drizzle-orm(\/.*)?$/ }, a => ({ path: "npm:drizzle-orm@0.45.4" + a.path.slice("drizzle-orm".length), external: true }));
    b.onResolve({ filter: /^zod(\/.*)?$/ }, a => ({ path: "npm:zod@4.6.7" + a.path.slice(3), external: true }));
    b.onResolve({ filter: /^postgres$/ }, () => ({ path: "npm:postgres@3.4.5", external: true }));
    b.onResolve({ filter: /^web-push$/ }, () => ({ path: "npm:web-push@3.6.7", external: true }));
    
  } }],
});
console.log("ok");
