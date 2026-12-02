import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { responseJsonSchema } from './prompt.js';

export type ModelImage = { mimeType: string; data: Buffer };

export type ModelRequest = { system: string; text: string; images: ModelImage[] };

/** A model reply. `model` names the model that actually answered, when it differs from `id`. */
export type ModelReply = string | undefined | { text: string | undefined; model: string };

/** What the diagnosis service needs from an AI model. Lets tests swap in a fake. */
export type DiagnoseModel = {
  id: string;
  generate(req: ModelRequest): Promise<ModelReply>;
};

/**
 * Default model, then cheaper fallbacks tried when it is overloaded or slow (common on the
 * free tier). Ids checked against Google's model list on 2026-11-28. Override with
 * GEMINI_MODEL and GEMINI_FALLBACK_MODELS (comma separated) without a code change.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const DEFAULT_FALLBACK_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash-lite'];

// The function may run for 60 s (api/diagnose.ts); leave room for Firestore writes.
const TOTAL_MS = 50_000;
// One model may take this long before we move on to the next one.
const ATTEMPT_MS = 20_000;

export function isOverloaded(err: unknown): boolean {
  const status = (err as { status?: unknown } | null)?.status;
  if (status === 429 || status === 503) return true;
  const message = err instanceof Error ? err.message : String(err);
  return /"code":\s*(429|503)|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/.test(message);
}

/** Tries each model in turn while the earlier ones are overloaded or too slow. */
export async function withFallback<T>(
  models: string[],
  call: (model: string, signal: AbortSignal) => Promise<T>,
  { totalMs = TOTAL_MS, attemptMs = ATTEMPT_MS } = {},
): Promise<{ value: T; model: string }> {
  const started = Date.now();
  const deadline = AbortSignal.timeout(totalMs);
  for (let i = 0; ; i++) {
    const model = models[i];
    const last = i === models.length - 1;
    // The last model gets whatever time is left.
    const attempt = last ? deadline : AbortSignal.any([deadline, AbortSignal.timeout(attemptMs)]);
    try {
      const value = await call(model, attempt);
      console.info('gemini replied', { model, ms: Date.now() - started });
      return { value, model };
    } catch (err) {
      const slow = attempt.aborted && !deadline.aborted;
      const next = !last && !deadline.aborted && (slow || isOverloaded(err));
      console.error('gemini call failed', { model, ms: Date.now() - started, reason: slow ? 'slow' : err instanceof Error ? err.message.slice(0, 120) : 'error', next });
      if (!next) throw err;
    }
  }
}

export function geminiModel(apiKey: string, modelId = DEFAULT_GEMINI_MODEL, fallbacks = DEFAULT_FALLBACK_MODELS): DiagnoseModel {
  const ai = new GoogleGenAI({ apiKey });
  const models = [modelId, ...fallbacks.filter((m) => m && m !== modelId)];
  return {
    id: modelId,
    async generate({ system, text, images }) {
      const { value, model } = await withFallback(models, (model, signal) =>
        ai.models.generateContent({
          model,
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
            abortSignal: signal,
          },
        }),
      );
      return { text: value.text, model };
    },
  };
}
