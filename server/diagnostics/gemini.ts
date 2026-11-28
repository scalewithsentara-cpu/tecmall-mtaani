import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { responseJsonSchema } from './prompt.js';

export type ModelImage = { mimeType: string; data: Buffer };

export type ModelRequest = { system: string; text: string; images: ModelImage[] };

/** What the diagnosis service needs from an AI model. Lets tests swap in a fake. */
export type DiagnoseModel = {
  id: string;
  generate(req: ModelRequest): Promise<string | undefined>;
};

/**
 * Guess: default model id. Gemini model names change often; set GEMINI_MODEL in the
 * Vercel project to pin the one you want without a code change.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

// The function may run for 60 s (api/diagnose.ts); leave room for Firestore writes.
const TIMEOUT_MS = 50_000;

/** Waits before each retry when Gemini says it is overloaded (common on the free tier). */
const RETRY_DELAYS_MS = [2_000, 5_000];

export function isOverloaded(err: unknown): boolean {
  const status = (err as { status?: unknown } | null)?.status;
  if (status === 429 || status === 503) return true;
  const message = err instanceof Error ? err.message : String(err);
  return /"code":\s*(429|503)|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/.test(message);
}

export function geminiModel(apiKey: string, modelId = DEFAULT_GEMINI_MODEL): DiagnoseModel {
  const ai = new GoogleGenAI({ apiKey });
  return {
    id: modelId,
    async generate({ system, text, images }) {
      const started = Date.now();
      const deadline = AbortSignal.timeout(TIMEOUT_MS);
      const call = () => ai.models.generateContent({
        model: modelId,
        contents: [
          {
            role: 'user',
            parts: [{ text }, ...images.map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data.toString('base64') } }))],
          },
        ],
        config: {
          systemInstruction: system,
          responseMimeType: 'application/json',
          responseJsonSchema,
          temperature: 0.2,
          maxOutputTokens: 4096,
          // A diagnosis needs care, not deep reasoning; low thinking keeps replies to seconds.
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: deadline,
        },
      });
      let response;
      for (let attempt = 0; ; attempt++) {
        try {
          response = await call();
          break;
        } catch (err) {
          const retry = attempt < RETRY_DELAYS_MS.length && isOverloaded(err) && !deadline.aborted;
          console.error('gemini call failed', { model: modelId, ms: Date.now() - started, attempt, retry });
          if (!retry) throw err;
          await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
        }
      }
      console.info('gemini replied', { model: modelId, ms: Date.now() - started, finish: response.candidates?.[0]?.finishReason });
      return response.text;
    },
  };
}
