import OpenAI from "openai";
import { logger } from "./logger";

let cachedClient: OpenAI | null = null;

export function getOpenAIClient(): OpenAI | null {
  const baseURL = process.env["AI_INTEGRATIONS_OPENAI_BASE_URL"];
  const apiKey = process.env["AI_INTEGRATIONS_OPENAI_API_KEY"];
  if (!baseURL || !apiKey) {
    logger.warn("Replit AI Integrations OpenAI env vars not present; falling back to deterministic meal planner");
    return null;
  }
  if (!cachedClient) {
    cachedClient = new OpenAI({
      apiKey,
      baseURL,
    });
  }
  return cachedClient;
}

export const AI_MODEL = "gpt-6.1-sol";
