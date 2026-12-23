import type { DiagnoseModel } from './model.js';

const NOT_A_PROBLEM = { inScope: true, possibleCauses: [], safetyWarning: null, followUpQuestions: [], considerReplacing: false };

const FAKE_ANSWERS = {
  health: {
    ...NOT_A_PROBLEM,
    intent: 'health',
    verdict: 'watch',
    summary: 'Your iPhone 12 is usable, but the battery is worn. 76% means it holds about three quarters of the charge it held when new, so plan for a new battery.',
    findings: [
      { title: 'Battery', status: 'watch', detail: '76% is below the 80% mark where Apple considers an iPhone 12 battery worn. It is not dangerous by itself.' },
      { title: 'Storage', status: 'good', detail: 'You said there is plenty of space left, which helps the phone stay fast.' },
      { title: 'Heat', status: 'good', detail: 'You have not noticed it getting hot, which is a good sign for the battery.' },
      { title: 'Software updates', status: 'unknown', detail: 'Check Settings > General > Software Update to see if it still gets new versions.' },
    ],
    steps: [
      { text: 'Turn on Optimised Battery Charging in the battery settings.', risk: 'safe' },
      { text: 'Keep the phone out of direct sun and hot cars.', risk: 'safe' },
      { text: 'Plan a battery replacement when it no longer lasts your day. Back up first.', risk: 'caution' },
    ],
    recommendProfessional: false,
    suggestedServiceCategoryIds: ['battery-replacement'],
    confidence: 'high',
  },
  meaning: {
    ...NOT_A_PROBLEM,
    intent: 'meaning',
    verdict: 'watch',
    summary: '"Service" next to Battery Health means the battery has worn down and the phone suggests replacing it. The phone is still safe to use.',
    findings: [
      { title: 'Why it shows', status: 'watch', detail: 'The battery now holds clearly less charge than when it was new.' },
      { title: 'What you may notice', status: 'watch', detail: 'Shorter battery life, and sometimes a slower phone when the battery is low.' },
    ],
    steps: [{ text: 'Replace the battery when the short battery life starts to bother you.', risk: 'safe' }],
    recommendProfessional: true,
    suggestedServiceCategoryIds: ['battery-replacement'],
    confidence: 'high',
  },
  buying: {
    ...NOT_A_PROBLEM,
    intent: 'buying',
    verdict: 'act',
    summary: 'Do not pay yet. The seller has not signed out of their account, and a phone that stays locked to someone else is of no use to you.',
    findings: [
      { title: 'Account lock', status: 'act', detail: 'The seller is still signed in. Ask them to sign out and reset the phone in front of you.' },
      { title: 'Battery', status: 'watch', detail: '81% is worn but usable. Expect to replace the battery within a year or so.' },
      { title: 'Buying from a shop', status: 'good', detail: 'You can go back if something is wrong. Ask for a receipt.' },
    ],
    steps: [
      { text: 'Have the seller sign out and reset the phone while you watch.', risk: 'safe' },
      { text: 'Dial *#06# and send the IMEI to 1555 to see if the phone is genuine. It does not show if it was stolen.', risk: 'safe' },
      { text: 'Make a real call, take photos and plug in a charger.', risk: 'safe' },
    ],
    recommendProfessional: false,
    suggestedServiceCategoryIds: [],
    confidence: 'medium',
  },
};

/**
 * A stand-in for the AI model for local development against the Firebase emulators, so the
 * whole flow can be clicked through without an API key. The handler only uses it
 * when the emulators are configured AND DIAGNOSE_FAKE_AI=true, never in production.
 */
export const fakeModel: DiagnoseModel = {
  id: 'fake-local-model',
  async generate({ text, images }) {
    const picked = /^Kind of question picked: (health|meaning|buying)/m.exec(text)?.[1];
    if (picked) return JSON.stringify(FAKE_ANSWERS[picked as keyof typeof FAKE_ANSWERS]);
    const vague = (text.split('"""')[1]?.trim().length ?? 0) < 40;
    return JSON.stringify({
      inScope: true,
      intent: 'problem',
      verdict: 'unknown',
      findings: [],
      considerReplacing: false,
      summary: vague
        ? 'There is not enough detail to say what is wrong yet. These are common causes, but I am not confident about any of them.'
        : `This sounds most like a charging problem, but I cannot be sure without seeing the device.${images.length ? ' The photo helps a little.' : ''}`,
      possibleCauses: [
        { title: 'Dirt or fluff in the charging port', likelihood: 'medium', kind: 'hardware', explanation: 'Pockets push lint into the port so the cable no longer sits fully.' },
        { title: 'Faulty cable or charger', likelihood: 'medium', kind: 'hardware', explanation: 'Cheap or worn cables often stop carrying enough current.' },
        { title: 'Worn-out battery', likelihood: 'low', kind: 'hardware', explanation: 'Batteries lose capacity after 2 to 3 years.' },
      ],
      steps: [
        { text: 'Try a different cable and charger that you know work.', risk: 'safe' },
        { text: 'Switch the phone off and gently clear the port with a wooden toothpick. Never use metal.', risk: 'caution' },
        { text: 'Restart the phone and charge it for 30 minutes while switched off.', risk: 'safe' },
      ],
      safetyWarning: null,
      followUpQuestions: vague ? ['How old is the device?', 'Does it charge at all, or only slowly?'] : [],
      recommendProfessional: false,
      suggestedServiceCategoryIds: ['charging-port-repair', 'battery-replacement'],
      confidence: vague ? 'low' : 'medium',
    });
  },
};
