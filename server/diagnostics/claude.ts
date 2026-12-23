import Anthropic, { type ClientOptions } from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { withFallback, type DiagnoseModel, type ModelImage } from './model.js';
import { responseJsonSchema } from './prompt.js';

/** Answers diagnoses, then a faster model if the first is overloaded or slow. */
export const CLAUDE_MODELS = ['claude-opus-5-6', 'claude-sonnet-5-6'];

// Out of the 50 s withFallback allows in total, so the second model still gets a fair try.
const ATTEMPT_MS = 30_000;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
type ImageType = (typeof IMAGE_TYPES)[number];

/** Claude replied, but without an answer we can use. */
class UnusableReply extends Error {
  constructor(readonly stopReason: string | null) {
    super(`no usable answer from Claude: ${stopReason}`);
  }
}

function worthAnotherModel(err: unknown): boolean {
  if (err instanceof UnusableReply) return err.stopReason === 'schema_enforcement_failed';
  if (err instanceof Anthropic.APIConnectionError) return true;
  return err instanceof Anthropic.APIError && (err.status === 429 || (err.status ?? 0) >= 500);
}

const readable = (img: ModelImage) => IMAGE_TYPES.includes(img.mimeType as ImageType);

export function claudeModel(apiKey: string, options: ClientOptions = {}): DiagnoseModel {
  // No SDK retries: a busy model hands over to the next one instead.
  const client = new Anthropic({ apiKey, maxRetries: 0, ...options });
  return {
    id: CLAUDE_MODELS[0]!,
    async generate({ system, text, images }) {
      // Claude cannot open HEIC, which some phones send when the browser cannot convert it.
      const photos = images.filter(readable);
      const skipped = images.length - photos.length;
      const note = skipped ? `\n\n(${skipped} attached photo(s) could not be opened. Say so in the summary.)` : '';

      const { value } = await withFallback(
        CLAUDE_MODELS,
        async (model, signal) => {
          const reply = await client.beta.messages.create(
            {
              model,
              max_tokens: 8000,
              system,
              messages: [
                {
                  role: 'user',
                  content: [
                    ...photos.map((img) => ({
                      type: 'image' as const,
                      source: { type: 'base64' as const, media_type: img.mimeType as ImageType, data: img.data.toString('base64') },
                    })),
                    { type: 'text', text: text + note },
                  ],
                },
              ],
              // A diagnosis needs care, not deep reasoning; low effort keeps replies to seconds.
              output_config: { effort: 'low', format: jsonSchemaOutputFormat(responseJsonSchema) },
              // If a safety filter wrongly declines a repair question, let another Claude model answer it.
              betas: ['server-side-fallback-2026-07-01'],
              fallbacks: 'default',
            },
            { signal },
          );
          if (reply.stop_reason !== 'end_turn') throw new UnusableReply(reply.stop_reason);
          return reply;
        },
        { attemptMs: ATTEMPT_MS, retry: worthAnotherModel },
      );
      const answer = value.content.filter((block) => block.type === 'text').at(-1);
      return { text: answer?.text, model: value.model };
    },
  };
}
