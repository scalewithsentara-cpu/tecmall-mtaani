export type ModelImage = { mimeType: string; data: Buffer };

export type ModelRequest = { system: string; text: string; images: ModelImage[] };

/** A model reply. `model` names the model that actually answered, when it differs from `id`. */
export type ModelReply = string | undefined | { text: string | undefined; model: string };

/** What the diagnosis service needs from an AI model. Lets tests swap in a fake. */
export type DiagnoseModel = {
  id: string;
  generate(req: ModelRequest): Promise<ModelReply>;
};

// The function may run for 60 s (api/diagnose.ts); leave room for Firestore writes.
const TOTAL_MS = 50_000;
// One model may take this long before we move on to the next one.
const ATTEMPT_MS = 20_000;

/** Overload and rate-limit errors as Gemini reports them. */
export function isOverloaded(err: unknown): boolean {
  const status = (err as { status?: unknown } | null)?.status;
  if (status === 429 || status === 503) return true;
  const message = err instanceof Error ? err.message : String(err);
  return /"code":\s*(429|503)|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/.test(message);
}

/** Tries each model in turn while the earlier ones are too slow or fail in a way `retry` accepts. */
export async function withFallback<T>(
  models: string[],
  call: (model: string, signal: AbortSignal) => Promise<T>,
  {
    totalMs = TOTAL_MS,
    attemptMs = ATTEMPT_MS,
    retry = isOverloaded,
  }: { totalMs?: number; attemptMs?: number; retry?: (err: unknown) => boolean } = {},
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
      console.info('ai replied', { model, ms: Date.now() - started });
      return { value, model };
    } catch (err) {
      const slow = attempt.aborted && !deadline.aborted;
      const next = !last && !deadline.aborted && (slow || retry(err));
      console.error('ai call failed', { model, ms: Date.now() - started, reason: slow ? 'slow' : err instanceof Error ? err.message.slice(0, 120) : 'error', next });
      if (!next) throw err;
    }
  }
}
