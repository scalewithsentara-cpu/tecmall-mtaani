import type { DeviceCategoryId, Intent, Locale } from '../../../shared/diagnostics';

/**
 * Tap-to-answer questions for "Check its health" and "Before I buy", so people do not have
 * to know what to write. The answers become plain lines in the question text (composeQuestion),
 * which the AI, the history list and shops can all read.
 */
export type GuidedQuestion = {
  id: string;
  label: string;
  hint?: string;
  /** one = pick one, many = pick any, text = short typed answer. */
  kind: 'one' | 'many' | 'text';
  options?: string[];
  placeholder?: string;
  /** Only for these devices. Missing means all. */
  devices?: DeviceCategoryId[];
};

export type Answers = Record<string, string[]>;

const WITH_BATTERY: DeviceCategoryId[] = ['phone', 'laptop', 'tablet', 'smartwatch'];

const en: Partial<Record<Intent, GuidedQuestion[]>> = {
  health: [
    { id: 'age', label: 'How old is it?', kind: 'one', options: ['Under 1 year', '1 to 2 years', '3 to 4 years', '5 years or more', 'Not sure'] },
    {
      id: 'battery',
      label: 'Battery health',
      hint: 'On iPhone: Settings > Battery > Battery Health. Many Android phones do not show it, so leave it empty if you cannot find it.',
      kind: 'text',
      placeholder: 'e.g. 76%',
      devices: WITH_BATTERY,
    },
    { id: 'storage', label: 'Storage', kind: 'one', options: ['Plenty of space', 'Almost full', 'Not sure'], devices: ['phone', 'laptop', 'tablet', 'desktop'] },
    {
      id: 'notice',
      label: 'Have you noticed any of these?',
      kind: 'many',
      options: ['Battery drains fast', 'Gets hot', 'Slow or freezes', 'Switches off by itself', 'Was dropped or got wet', 'None of these'],
    },
  ],
  buying: [
    { id: 'condition', label: 'What are you buying?', kind: 'one', options: ['Brand new', 'Refurbished or ex-UK', 'Used', 'Not sure'] },
    { id: 'seller', label: 'Who is selling it?', kind: 'one', options: ['A shop', 'Someone online', 'Someone I know'] },
    { id: 'battery', label: 'Battery health, if you know it', kind: 'text', placeholder: 'e.g. 81%', devices: WITH_BATTERY },
    {
      id: 'checked',
      label: 'What have you checked so far?',
      hint: 'Not seen it yet? Leave this empty and we will tell you what to check.',
      kind: 'many',
      options: ['Seller signed out of their account', 'Seller is still signed in', 'IMEI sent to 1555', 'Calls, camera and charging work', 'There is a receipt'],
      devices: ['phone', 'tablet'],
    },
    {
      id: 'checked',
      label: 'What have you checked so far?',
      hint: 'Not seen it yet? Leave this empty and we will tell you what to check.',
      kind: 'many',
      options: ['It switches on and works', 'Seller signed out of their account', 'Seller is still signed in', 'There is a receipt'],
      devices: ['laptop', 'desktop', 'tv', 'smartwatch', 'router', 'console', 'audio', 'printer', 'other'],
    },
  ],
};

const sw: Partial<Record<Intent, GuidedQuestion[]>> = {
  health: [
    { id: 'age', label: 'Kina umri gani?', kind: 'one', options: ['Chini ya mwaka 1', 'Miaka 1 hadi 2', 'Miaka 3 hadi 4', 'Miaka 5 au zaidi', 'Sina uhakika'] },
    {
      id: 'battery',
      label: 'Afya ya betri (Battery Health)',
      hint: 'Kwa iPhone: Settings > Battery > Battery Health. Simu nyingi za Android hazionyeshi, kwa hivyo acha wazi usipoiona.',
      kind: 'text',
      placeholder: 'mf. 76%',
      devices: WITH_BATTERY,
    },
    { id: 'storage', label: 'Nafasi ya kuhifadhi (storage)', kind: 'one', options: ['Kuna nafasi ya kutosha', 'Inakaribia kujaa', 'Sina uhakika'], devices: ['phone', 'laptop', 'tablet', 'desktop'] },
    {
      id: 'notice',
      label: 'Umeona lolote kati ya haya?',
      kind: 'many',
      options: ['Betri inaisha haraka', 'Kinapata joto', 'Ni polepole au kinakwama', 'Kinajizima chenyewe', 'Kilianguka au kililowa maji', 'Hakuna hata moja'],
    },
  ],
  buying: [
    { id: 'condition', label: 'Unanunua kipi?', kind: 'one', options: ['Kipya kabisa', 'Refurbished au ex-UK', 'Kilichotumika', 'Sina uhakika'] },
    { id: 'seller', label: 'Nani anauza?', kind: 'one', options: ['Duka', 'Mtu mtandaoni', 'Mtu ninayemjua'] },
    { id: 'battery', label: 'Afya ya betri, kama unaijua', kind: 'text', placeholder: 'mf. 81%', devices: WITH_BATTERY },
    {
      id: 'checked',
      label: 'Umeshaangalia nini?',
      hint: 'Bado hujakiona? Acha wazi, tutakuambia cha kuangalia.',
      kind: 'many',
      options: ['Muuzaji ameondoa akaunti yake', 'Akaunti ya muuzaji bado imo', 'IMEI imetumwa kwa 1555', 'Simu, kamera na chaji zinafanya kazi', 'Kuna risiti'],
      devices: ['phone', 'tablet'],
    },
    {
      id: 'checked',
      label: 'Umeshaangalia nini?',
      hint: 'Bado hujakiona? Acha wazi, tutakuambia cha kuangalia.',
      kind: 'many',
      options: ['Kinawaka na kufanya kazi', 'Muuzaji ameondoa akaunti yake', 'Akaunti ya muuzaji bado imo', 'Kuna risiti'],
      devices: ['laptop', 'desktop', 'tv', 'smartwatch', 'router', 'console', 'audio', 'printer', 'other'],
    },
  ],
};

const GUIDED: Record<Locale, Partial<Record<Intent, GuidedQuestion[]>>> = { 'en-KE': en, 'sw-KE': sw };

export function guidedQuestions(locale: Locale, intent: Intent | null, device: DeviceCategoryId): GuidedQuestion[] {
  const all = (intent && GUIDED[locale][intent]) ?? [];
  return all.filter((q) => !q.devices || q.devices.includes(device));
}

/** Turns the taps and notes into the question text. Only answers to the shown questions count. */
export function composeQuestion(title: string, questions: GuidedQuestion[], answers: Answers, notes: string): string {
  const lines = questions.flatMap((q) => {
    const given = (answers[q.id] ?? [])
      .map((a) => a.trim())
      .filter((a) => a && (q.kind === 'text' || q.options?.includes(a)));
    return given.length ? [`${q.label.replace(/[?:]$/, '')}: ${given.join(', ')}`] : [];
  });
  return [title, ...lines, notes.trim()].filter(Boolean).join('\n');
}
