import {
  DISCLAIMERS,
  SERVICE_CATEGORIES,
  type Confidence,
  type DiagnosisResult,
  type Likelihood,
  type Locale,
  type PossibleCause,
  type ServiceCategoryId,
} from '../../shared/diagnostics.js';

/**
 * Turns whatever the model returned into a DiagnosisResult we are willing to store
 * and show. Structured output usually matches the schema, but we never trust it:
 * every field is checked, clipped and defaulted here, and the disclaimer always
 * comes from us, not the model.
 */

const LEVELS = ['low', 'medium', 'high'] as const;
const KINDS = ['hardware', 'software', 'user', 'unknown'] as const;

function str(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  const t = v.trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}

function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

export class InvalidModelOutput extends Error {}

export function parseModelJson(text: string | undefined): unknown {
  if (!text) throw new InvalidModelOutput('empty response');
  // Tolerate a fenced block in case a model ignores responseMimeType.
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new InvalidModelOutput('response is not JSON');
  }
}

export function normalizeResult(raw: unknown, opts: { model: string; locale: Locale }): DiagnosisResult {
  if (!raw || typeof raw !== 'object') throw new InvalidModelOutput('response is not an object');
  const r = raw as Record<string, unknown>;

  const summary = str(r.summary, 1200);
  if (!summary) throw new InvalidModelOutput('missing summary');

  const inScope = r.inScope !== false;

  const possibleCauses: PossibleCause[] = inScope
    ? arr(r.possibleCauses)
        .map((c) => (c && typeof c === 'object' ? (c as Record<string, unknown>) : {}))
        .map((c) => ({
          title: str(c.title, 120),
          likelihood: pick<Likelihood>(c.likelihood, LEVELS, 'low'),
          kind: pick(c.kind, KINDS, 'unknown'),
          explanation: str(c.explanation, 600),
        }))
        .filter((c) => c.title)
        .slice(0, 4)
    : [];

  const steps = inScope
    ? arr(r.steps)
        .map((s) => (s && typeof s === 'object' ? (s as Record<string, unknown>) : {}))
        .map((s) => ({ text: str(s.text, 500), risk: pick(s.risk, ['safe', 'caution'] as const, 'caution') }))
        .filter((s) => s.text)
        .slice(0, 7)
        .map((s, i) => ({ order: i + 1, ...s }))
    : [];

  const followUpQuestions = arr(r.followUpQuestions)
    .map((q) => str(q, 300))
    .filter(Boolean)
    .slice(0, 3);

  const safetyWarning = str(r.safetyWarning, 500) || null;

  const suggestedServiceCategoryIds = [
    ...new Set(arr(r.suggestedServiceCategoryIds).filter((id): id is ServiceCategoryId => SERVICE_CATEGORIES.includes(id as ServiceCategoryId))),
  ].slice(0, 3);

  let confidence = pick<Confidence>(r.confidence, LEVELS, 'low');
  // Nothing concrete to stand on means we are not confident, whatever the model said.
  if (possibleCauses.length === 0) confidence = 'low';
  // "High" confidence with no cause rated high is inconsistent; step it down.
  if (confidence === 'high' && !possibleCauses.some((c) => c.likelihood === 'high')) confidence = 'medium';

  const recommendProfessional = r.recommendProfessional === true || safetyWarning !== null;

  return {
    model: opts.model,
    inScope,
    summary,
    possibleCauses,
    steps,
    safetyWarning,
    followUpQuestions,
    recommendProfessional,
    suggestedServiceCategoryIds,
    confidence,
    disclaimer: DISCLAIMERS[opts.locale],
  };
}
