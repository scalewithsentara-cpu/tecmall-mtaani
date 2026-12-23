import type { DiagnoseModel } from './model.js';

/**
 * A stand-in for the AI model for local development against the Firebase emulators, so the
 * whole flow can be clicked through without an API key. The handler only uses it
 * when the emulators are configured AND DIAGNOSE_FAKE_AI=true, never in production.
 */
export const fakeModel: DiagnoseModel = {
  id: 'fake-local-model',
  async generate({ text, images }) {
    const vague = (text.split('"""')[1]?.trim().length ?? 0) < 40;
    return JSON.stringify({
      inScope: true,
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
