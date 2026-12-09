// Replit used an OpenAI-compatible client. Here the same call goes to Claude when ANTHROPIC_API_KEY is set;
// without a key it returns null and Pantrywise uses its own rule-based planner.
import { logger } from "./logger-shim.ts";
export const AI_MODEL = Deno.env.get("PANTRYWISE_MODEL") || "claude-sonnet-5-5";
type Msg = { role: string; content: string };
export function getOpenAIClient() {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) { logger.warn("ANTHROPIC_API_KEY missing; using rule-based planner"); return null; }
  return {
    chat: { completions: { async create(o: { messages: Msg[]; max_completion_tokens?: number; response_format?: unknown }) {
      const system = o.messages.filter(m => m.role === "system").map(m => m.content).join("\n\n") + "\n\nRespond with one JSON object only, no prose and no code fences.";
      const messages = o.messages.filter(m => m.role !== "system").map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: AI_MODEL, max_tokens: Math.min(o.max_completion_tokens ?? 4096, 16000), system, messages }),
      });
      if (!r.ok) throw new Error("Claude API " + r.status + ": " + (await r.text()).slice(0, 300));
      const j = await r.json();
      const text: string = (j.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
      const a = text.indexOf("{"), b = text.lastIndexOf("}");
      return { choices: [{ message: { content: a >= 0 && b > a ? text.slice(a, b + 1) : text } }] };
    } } },
  };
}
