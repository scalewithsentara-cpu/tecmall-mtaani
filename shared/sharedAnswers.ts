import type { DeviceCategoryId, DiagnosisResult, Locale } from './diagnostics.js';
import { SITE_URL } from './shopLinks.js';

/**
 * Answers people chose to share: techmtaani.online/a/<id> opens sharedAnswers/{id}
 * (docs/data-model.md 3.21). A copy of the answer and the gadget, never the person,
 * their question or their photos.
 */
export type SharedAnswer = {
  device: { categoryId: DeviceCategoryId | null; brand: string | null; model: string | null };
  locale: Locale;
  /** The follow-up questions stay out: they are for the person who asked. */
  result: Omit<DiagnosisResult, 'model' | 'followUpQuestions'>;
};

/** The ?ref= code that counts people who arrive through a shared answer (Admin > Group links). */
export const SHARED_ANSWER_REF = 'answer';

const SHARE_ID = /^[A-Za-z0-9]{12}$/;
export const isShareId = (id: string): boolean => SHARE_ID.test(id);

export const sharedAnswerUrl = (id: string): string => `${SITE_URL}/a/${id}`;
