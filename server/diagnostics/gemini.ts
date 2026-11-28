import { GoogleGenAI } from '@google/genai';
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

const TIMEOUT_MS = 45_000;

export function geminiModel(apiKey: string, modelId = DEFAULT_GEMINI_MODEL): DiagnoseModel {
  const ai = new GoogleGenAI({ apiKey });
  return {
    id: modelId,
    async generate({ system, text, images }) {
      const response = await ai.models.generateContent({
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
          abortSignal: AbortSignal.timeout(TIMEOUT_MS),
        },
      });
      return response.text;
    },
  };
}
