// Calls Claude for the kitchen helpers. Returns null when no key is configured, so callers can fall back.
import { logger } from "./logger";

const env = (k: string): string | undefined =>
  (globalThis as any).Deno?.env?.get?.(k) ?? (globalThis as any).process?.env?.[k];

export const CLAUDE_MODEL = env("PANTRYWISE_MODEL") || "claude-sonnet-5-5";

type Part = { type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

export function claudeAvailable(): boolean {
  return !!env("ANTHROPIC_API_KEY");
}

/** Ask Claude for one JSON object. `parts` is the user turn (text, and optionally images). */
export async function claudeJson<T>(system: string, parts: Part[], maxTokens = 4096): Promise<T | null> {
  const key = env("ANTHROPIC_API_KEY");
  if (!key) return null;
  const r = await fetch((env("PANTRYWISE_CLAUDE_URL") || "https://api.anthropic.com/v1/messages"), {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens,
      system: system + "\n\nRăspunde cu un singur obiect JSON valid, fără alt text și fără blocuri de cod.",
      messages: [{ role: "user", content: parts }],
    }),
  });
  if (!r.ok) {
    logger.error({ status: r.status, body: (await r.text()).slice(0, 400) }, "Claude request failed");
    throw new Error("ai_failed");
  }
  const j: any = await r.json();
  const text: string = (j.content ?? []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("ai_bad_json");
  return JSON.parse(text.slice(a, b + 1)) as T;
}
