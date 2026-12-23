import type { Locale, Verdict } from '../../../shared/diagnostics';
import type { BatteryLevel } from '../../../shared/gadgets';

export type GadgetStrings = {
  title: string;
  subtitle: string;
  all: string;
  emptyTitle: string;
  emptyBody: string;
  add: string;
  addTitle: string;
  nickname: string;
  nicknamePlaceholder: string;
  needName: string;
  save: string;
  saving: string;
  cancel: string;
  saveFailed: string;
  guest: string;
  signIn: string;
  due: string;
  nextCheck: string;
  noCheck: string;
  notFound: string;
  verdict: Record<Verdict, string>;
  battery: string;
  level: Record<BatteryLevel, string>;
  levelBody: Record<BatteryLevel, string>;
  batteryUnknown: string;
  /** {n} and {date} are filled in. */
  dropped: string;
  steady: string;
  findBattery: string;
  checkTitle: string;
  checkHint: string;
  checkDone: string;
  batteryNow: string;
  batteryHint: string;
  batteryBad: string;
  how: string;
  fine: string;
  changed: string;
  pickOne: string;
  saveCheck: string;
  changedTitle: string;
  changedCta: string;
  fullCheck: string;
  history: string;
  quick: string;
  full: string;
  chartLabel: string;
  ask: string;
  sellTitle: string;
  sellCta: string;
  remind: string;
  remove: string;
  removeConfirm: string;
  promptTitle: string;
  promptBody: string;
  promptSave: string;
  promptAdd: string;
  saved: string;
  open: string;
  homeTitle: string;
  homeBody: string;
  homeCta: string;
};

const en: GadgetStrings = {
  title: 'My gadgets',
  subtitle: 'Save your phone, laptop or tablet and see how it is holding up over time.',
  all: 'All my gadgets',
  emptyTitle: 'Keep your gadget healthy',
  emptyBody: 'Save it once, then do a ten-second check-up every month. You will see when the battery starts to wear, before it lets you down.',
  add: 'Add a gadget',
  addTitle: 'Which gadget is it?',
  nickname: 'Nickname (optional)',
  nicknamePlaceholder: "e.g. Mum's phone",
  needName: 'Add the brand or model, so you can recognise it.',
  save: 'Save gadget',
  saving: 'Saving…',
  cancel: 'Cancel',
  saveFailed: "That didn't save. Check your connection and try again.",
  guest: 'You are a guest, so these gadgets are only kept in this browser.',
  signIn: 'Sign in to keep them',
  due: 'Check-up due',
  nextCheck: 'Next check-up {date}',
  noCheck: 'No check-up yet',
  notFound: "We couldn't find that gadget. It may have been removed.",
  verdict: { good: 'In good shape', watch: 'Keep an eye on it', act: 'Needs attention', unknown: 'Not sure yet' },
  battery: 'Battery health',
  level: { strong: 'Strong', normal: 'Normal wear', worn: 'Worn' },
  levelBody: {
    strong: 'It holds almost as much as when it was new.',
    normal: 'It holds a little less than when it was new. That is expected with use.',
    worn: 'It runs out faster than it used to. Plan for a new battery, not a new gadget.',
  },
  batteryUnknown: 'Add the battery health at your next check-up to start its history.',
  dropped: 'Down {n}% since {date}.',
  steady: 'No drop since {date}.',
  findBattery: 'Find battery replacement',
  checkTitle: 'Monthly check-up',
  checkHint: 'Takes ten seconds.',
  checkDone: 'Check-up saved. See you next month.',
  batteryNow: 'Battery health now',
  batteryHint: 'On iPhone: Settings > Battery > Battery Health. Leave it empty if your gadget does not show it.',
  batteryBad: 'Battery health is a number from 1 to 100.',
  how: 'How has it been?',
  fine: 'Working fine',
  changed: 'Something changed',
  pickOne: 'Tell us how it has been.',
  saveCheck: 'Save check-up',
  changedTitle: "Something changed? Let's find out why.",
  changedCta: 'Tell us what changed',
  fullCheck: 'Get a full health check',
  history: 'Check-ups so far',
  quick: 'Quick check-up',
  full: 'Full health check',
  chartLabel: 'Battery health over time',
  ask: 'Ask about it',
  sellTitle: 'In good shape and thinking of an upgrade?',
  sellCta: 'Sell it on TechMtaani',
  remind: 'Remind me every month',
  remove: 'Remove this gadget',
  removeConfirm: 'Tap again to remove it and its history',
  promptTitle: 'Keep this in My Gadgets',
  promptBody: 'Save it and check again next month to see what has changed.',
  promptSave: 'Save {name}',
  promptAdd: 'Add to {name}',
  saved: 'Saved in My Gadgets',
  open: 'Open {name}',
  homeTitle: 'Save your gadget. Check it every month.',
  homeBody: 'See its battery health over time and know when to act.',
  homeCta: 'Add your gadget',
};

const sw: GadgetStrings = {
  title: 'Gadgets zangu',
  subtitle: 'Hifadhi simu, laptop au tablet yako uone inavyoendelea kadiri muda unavyopita.',
  all: 'Gadgets zangu zote',
  emptyTitle: 'Tunza gadget yako',
  emptyBody: 'Ihifadhi mara moja, kisha iangalie kwa sekunde kumi kila mwezi. Utaona betri inapoanza kuchoka kabla haijakuangusha.',
  add: 'Ongeza gadget',
  addTitle: 'Ni gadget gani?',
  nickname: 'Jina la utani (si lazima)',
  nicknamePlaceholder: 'mf. Simu ya mama',
  needName: 'Andika kampuni au modeli, ili uitambue.',
  save: 'Hifadhi gadget',
  saving: 'Inahifadhi…',
  cancel: 'Ghairi',
  saveFailed: 'Haikuhifadhiwa. Angalia mtandao wako ujaribu tena.',
  guest: 'Wewe ni mgeni, kwa hivyo gadgets hizi zinahifadhiwa kwenye browser hii tu.',
  signIn: 'Ingia ili zisipotee',
  due: 'Wakati wa kuangalia',
  nextCheck: 'Angalia tena {date}',
  noCheck: 'Bado haijaangaliwa',
  notFound: 'Hatukupata gadget hiyo. Huenda iliondolewa.',
  verdict: { good: 'Iko katika hali nzuri', watch: 'Endelea kuiangalia', act: 'Inahitaji kushughulikiwa', unknown: 'Bado hatuna uhakika' },
  battery: 'Afya ya betri',
  level: { strong: 'Imara', normal: 'Uchakavu wa kawaida', worn: 'Imechoka' },
  levelBody: {
    strong: 'Inahifadhi chaji karibu kama ilipokuwa mpya.',
    normal: 'Inahifadhi chaji kidogo kuliko ilipokuwa mpya. Hiyo ni kawaida kwa matumizi.',
    worn: 'Inaisha haraka kuliko zamani. Panga kubadilisha betri, si gadget nzima.',
  },
  batteryUnknown: 'Andika afya ya betri utakapoangalia tena, ili tuanze historia yake.',
  dropped: 'Imeshuka {n}% tangu {date}.',
  steady: 'Haijashuka tangu {date}.',
  findBattery: 'Tafuta wa kubadilisha betri',
  checkTitle: 'Ukaguzi wa mwezi',
  checkHint: 'Inachukua sekunde kumi.',
  checkDone: 'Imehifadhiwa. Tuonane mwezi ujao.',
  batteryNow: 'Afya ya betri sasa',
  batteryHint: 'Kwa iPhone: Settings > Battery > Battery Health. Acha wazi kama gadget yako haionyeshi.',
  batteryBad: 'Afya ya betri ni nambari kati ya 1 na 100.',
  how: 'Imekuwaje?',
  fine: 'Inafanya kazi vizuri',
  changed: 'Kuna kilichobadilika',
  pickOne: 'Tuambie imekuwaje.',
  saveCheck: 'Hifadhi ukaguzi',
  changedTitle: 'Kuna kilichobadilika? Tutafute sababu.',
  changedCta: 'Tuambie kilichobadilika',
  fullCheck: 'Pata ukaguzi kamili wa afya',
  history: 'Ukaguzi uliofanywa',
  quick: 'Ukaguzi wa haraka',
  full: 'Ukaguzi kamili',
  chartLabel: 'Afya ya betri kadiri muda unavyopita',
  ask: 'Uliza kuihusu',
  sellTitle: 'Iko sawa na unafikiria kununua nyingine?',
  sellCta: 'Iuze kwenye TechMtaani',
  remind: 'Nikumbushe kila mwezi',
  remove: 'Ondoa gadget hii',
  removeConfirm: 'Gusa tena kuiondoa pamoja na historia yake',
  promptTitle: 'Iweke kwenye Gadgets zangu',
  promptBody: 'Ihifadhi, kisha iangalie tena mwezi ujao uone kilichobadilika.',
  promptSave: 'Hifadhi {name}',
  promptAdd: 'Ongeza kwenye {name}',
  saved: 'Imehifadhiwa kwenye Gadgets zangu',
  open: 'Fungua {name}',
  homeTitle: 'Hifadhi gadget yako. Iangalie kila mwezi.',
  homeBody: 'Ona afya ya betri yake kadiri muda unavyopita, ujue wakati wa kuchukua hatua.',
  homeCta: 'Ongeza gadget yako',
};

export const GADGET_STRINGS: Record<Locale, GadgetStrings> = { 'en-KE': en, 'sw-KE': sw };

export function shortDay(ms: number, locale: Locale): string {
  const d = new Date(ms);
  const year = d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString(locale === 'sw-KE' ? 'sw-KE' : 'en-GB', { day: 'numeric', month: 'short', year });
}
