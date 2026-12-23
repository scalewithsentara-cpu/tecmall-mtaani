/**
 * Smart Diagnostics types and constants shared by the React app (src/) and the
 * server function (api/, server/). Pure data only: no imports, no Node or DOM APIs.
 * Field names follow docs/data-model.md section 3.7.
 */

export const LOCALES = ['en-KE', 'sw-KE'] as const;
export type Locale = (typeof LOCALES)[number];

export function toLocale(value: unknown): Locale {
  return value === 'sw-KE' ? 'sw-KE' : 'en-KE';
}

/**
 * Device kinds a person picks from. Stored as device.categoryId.
 * Guess: these match `categories` documents of kind 'device' once an admin seeds them.
 */
export const DEVICE_CATEGORIES = [
  'phone',
  'laptop',
  'tablet',
  'desktop',
  'tv',
  'smartwatch',
  'router',
  'console',
  'audio',
  'printer',
  'other',
] as const;
export type DeviceCategoryId = (typeof DEVICE_CATEGORIES)[number];

/**
 * Service categories the AI may suggest, so "Find a professional" can query Nearby
 * Services. Guess: ids to be seeded as `categories` of kind 'service'. The server drops
 * any id the model returns that is not on this list.
 */
export const SERVICE_CATEGORIES = [
  'phone-screen-repair',
  'phone-repair',
  'battery-replacement',
  'charging-port-repair',
  'water-damage-repair',
  'laptop-repair',
  'computer-repair',
  'software-support',
  'data-recovery',
  'networking-internet',
  'tv-electronics-repair',
  'console-repair',
  'printer-repair',
] as const;
export type ServiceCategoryId = (typeof SERVICE_CATEGORIES)[number];

/**
 * What kind of question this is. The person can pick one (session.intent, a hint); the AI
 * says which one it answered (result.intent), and the answer page follows that.
 */
export const INTENTS = ['problem', 'health', 'meaning', 'buying'] as const;
export type Intent = (typeof INTENTS)[number];

export function toIntent(value: unknown): Intent | null {
  return INTENTS.includes(value as Intent) ? (value as Intent) : null;
}

/** Overall answer for health, meaning and buying questions: fine, keep an eye on it, or act. */
export const VERDICTS = ['good', 'watch', 'act', 'unknown'] as const;
export type Verdict = (typeof VERDICTS)[number];

/** One thing we looked at (battery, storage, account lock…) and how it looks. */
export type Finding = { title: string; status: Verdict; detail: string };

export const MAX_ATTACHMENTS = 3;
export const MAX_PROBLEM_LENGTH = 4000;
export const MIN_PROBLEM_LENGTH = 10;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** Largest photo the upload endpoint takes (Vercel functions accept bodies up to 4.5 MB). */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export type Likelihood = 'low' | 'medium' | 'high';
export type Confidence = 'low' | 'medium' | 'high';
export type StepRisk = 'safe' | 'caution';

export type PossibleCause = {
  title: string;
  likelihood: Likelihood;
  kind: 'hardware' | 'software' | 'user' | 'unknown';
  explanation: string;
};

export type DiagnosisStep = { order: number; text: string; risk: StepRisk };

/** diagnosticSessions.result, written only by the server. */
export type DiagnosisResult = {
  model: string;
  /** False when the request is not a gadget problem; the summary then says so. */
  inScope: boolean;
  /** Missing on answers from before 2026-12-23, which were all problems. */
  intent?: Intent;
  /** Null for problems, which have likely causes instead. */
  verdict?: Verdict | null;
  findings?: Finding[];
  /** True when repair is likely not worth it and a replacement makes more sense. */
  considerReplacing?: boolean;
  summary: string;
  possibleCauses: PossibleCause[];
  steps: DiagnosisStep[];
  /** Urgent safety advice (swollen battery, burning smell, water + power), or null. */
  safetyWarning: string | null;
  /** What would help narrow it down, asked when the model is unsure. */
  followUpQuestions: string[];
  recommendProfessional: boolean;
  suggestedServiceCategoryIds: ServiceCategoryId[];
  confidence: Confidence;
  disclaimer: string;
  // analysedAt is a Firestore timestamp, added by the server.
};

export type SessionStatus = 'submitted' | 'analysing' | 'completed' | 'failed';

export const OUTCOME_STATUSES = ['pending', 'resolved_self', 'resolved_with_provider', 'unresolved', 'abandoned'] as const;
export type OutcomeStatus = (typeof OUTCOME_STATUSES)[number];

/** Outcomes that count as a Successful Assistance Outcome (data-model.md section 5). */
export const SAO_SUCCESS: readonly OutcomeStatus[] = ['resolved_self', 'resolved_with_provider'];

export const DISCLAIMERS: Record<Locale, string> = {
  'en-KE':
    'This is guidance, not a definitive technical assessment. If you are unsure, or a step feels risky, stop and ask a qualified technician.',
  'sw-KE':
    'Huu ni mwongozo tu, si tathmini kamili ya kiufundi. Ukiwa na shaka, au hatua fulani ikionekana hatari, acha na umwone fundi aliyehitimu.',
};

/** Error codes the diagnose endpoint returns, so the UI can show a translated message. */
export type DiagnoseErrorCode =
  | 'unauthenticated'
  | 'not_found'
  | 'suspended'
  | 'in_progress'
  | 'rate_limited'
  | 'busy'
  | 'bad_attachments'
  | 'ai_failed'
  | 'not_configured'
  | 'bad_request';
