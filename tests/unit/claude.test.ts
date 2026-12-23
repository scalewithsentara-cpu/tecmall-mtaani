import { afterEach, describe, expect, test, vi } from 'vitest';
import { claudeModel, CLAUDE_MODELS } from '../../server/diagnostics/claude.js';
import { modelFromEnv } from '../../server/diagnostics/handler.js';

type Sent = { model: string; system: string; messages: { content: { type: string; text?: string; source?: unknown }[] }[]; output_config: { effort: string; format: { schema: { additionalProperties: boolean } } } };

/** A Claude API that gives the listed replies in turn and records what it was sent. */
function api(...replies: { status?: number; body: unknown }[]) {
  const sent: Sent[] = [];
  const fetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)) as Sent);
    const { status = 200, body } = replies[sent.length - 1]!;
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  });
  return { sent, model: claudeModel('test-key', { fetch: fetch as unknown as typeof globalThis.fetch }) };
}

const answer = (model: string, stop_reason = 'end_turn') => ({
  body: { id: 'msg_1', type: 'message', role: 'assistant', model, stop_reason, content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: '{"summary":"ok"}' }], usage: { input_tokens: 1, output_tokens: 1 } },
});
const failure = (status: number, type: string) => ({ status, body: { type: 'error', error: { type, message: type } } });
const ask = { system: 'rules', text: 'Will not charge', images: [] };
const [first, second] = CLAUDE_MODELS as [string, string];

describe('claudeModel', () => {
  test('sends the rules, problem and photo, and returns the answer with the model that gave it', async () => {
    const { model, sent } = api(answer(first));
    const reply = await model.generate({ ...ask, images: [{ mimeType: 'image/jpeg', data: Buffer.from('photo') }] });
    expect(reply).toEqual({ text: '{"summary":"ok"}', model: first });
    expect(sent[0]!.system).toBe('rules');
    expect(sent[0]!.messages[0]!.content).toEqual([
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: Buffer.from('photo').toString('base64') } },
      { type: 'text', text: 'Will not charge' },
    ]);
    expect(sent[0]!.output_config.effort).toBe('low');
    expect(sent[0]!.output_config.format.schema.additionalProperties).toBe(false);
  });

  test('leaves out a photo Claude cannot open and says so', async () => {
    const { model, sent } = api(answer(first));
    await model.generate({ ...ask, images: [{ mimeType: 'image/heic', data: Buffer.from('x') }] });
    const content = sent[0]!.messages[0]!.content;
    expect(content).toHaveLength(1);
    expect(content[0]!.text).toContain('1 attached photo(s) could not be opened');
  });

  test.each([
    ['is overloaded', failure(529, 'overloaded_error')],
    ['is rate limited', failure(429, 'rate_limit_error')],
    ['cannot match the format', answer(first, 'schema_enforcement_failed')],
  ])('asks the second model when the first %s', async (_name, reply) => {
    const { model, sent } = api(reply, answer(second));
    expect(await model.generate(ask)).toMatchObject({ model: second });
    expect(sent.map((s) => s.model)).toEqual([first, second]);
  });

  test.each([
    ['a bad key', failure(401, 'authentication_error')],
    ['no credit left', failure(400, 'invalid_request_error')],
    ['a refusal', answer(first, 'refusal')],
    ['a cut-off answer', answer(first, 'max_tokens')],
  ])('fails without trying again on %s', async (_name, reply) => {
    const { model, sent } = api(reply);
    await expect(model.generate(ask)).rejects.toThrow();
    expect(sent).toHaveLength(1);
  });
});

describe('modelFromEnv', () => {
  afterEach(() => vi.unstubAllEnvs());

  test('uses Claude when its key is set, Gemini only until then', () => {
    vi.stubEnv('GEMINI_API_KEY', 'g');
    vi.stubEnv('GEMINI_MODEL', '');
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    expect(modelFromEnv()?.id).toMatch(/^gemini/);
    vi.stubEnv('ANTHROPIC_API_KEY', ' c\n');
    expect(modelFromEnv()?.id).toBe(first);
  });
});
