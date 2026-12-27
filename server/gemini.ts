import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-helium";

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new HttpError(
      503,
      "Gemini API key is not configured. Please verify GEMINI_API_KEY in Settings > Secrets."
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedClient;
}

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (error instanceof HttpError) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      const isTransient =
        /\b(429|500|502|503|504)\b/.test(message) ||
        /RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded|timeout/i.test(message);

      if (!isTransient || attempt === maxAttempts) {
        throw mapGeminiError(error);
      }
      const delayMs = 450 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw mapGeminiError(lastError);
}

export function mapGeminiError(error: unknown): HttpError {
  if (error instanceof HttpError) {
    return error;
  }
  const message = error instanceof Error ? error.message : String(error);

  if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(message)) {
    return new HttpError(
      403,
      "The Gemini API key could not be authorized. Please check your key in Settings > Secrets."
    );
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(message)) {
    return new HttpError(
      429,
      "The AI service is temporarily rate-limited. Please wait a moment and try again."
    );
  }
  if (/NOT_FOUND|404/i.test(message)) {
    return new HttpError(
      502,
      "The configured Gemini model could not be reached. Please try again shortly."
    );
  }
  return new HttpError(
    502,
    "Unable to complete the AI request right now. Please try again."
  );
}

export function parseJsonResponse<T>(rawText: string | undefined, context: string): T {
  const cleaned = (rawText ?? "").trim();
  if (!cleaned) {
    throw new HttpError(502, `The AI returned an empty response while generating ${context}.`);
  }
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : cleaned;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    throw new HttpError(
      502,
      `The AI response for ${context} could not be parsed. Please try again.`
    );
  }
}
