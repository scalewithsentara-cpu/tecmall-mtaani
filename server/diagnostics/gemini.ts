import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { withFallback, type DiagnoseModel } from './model.js';
import { responseJsonSchema } from './prompt.js';

/**
 * Default model, then cheaper fallbacks tried when it is overloaded or slow (common on the
 * free tier). Ids checked against Google's model list on 2026-11-28. Override with
 * GEMINI_MODEL and GEMINI_FALLBACK_MODELS (comma separated) without a code change.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const DEFAULT_FALLBACK_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash-lite'];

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
