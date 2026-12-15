import type { DeviceCategoryId, DiagnoseErrorCode, Locale, OutcomeStatus, ServiceCategoryId } from '../../../shared/diagnostics';

/**
 * Smart Diagnostics copy in English and Kiswahili.
 * Guess: the Kiswahili was written without a native-speaker review. Please have it
 * checked before the pilot.
 */

type Strings = {
  languageLabel: string;
  title: string;
  subtitle: string;
  deviceQuestion: string;
  devices: Record<DeviceCategoryId, string>;
  brand: string;
  brandPlaceholder: string;
  model: string;
  modelPlaceholder: string;
  problem: string;
  problemPlaceholder: string;
  problemTooShort: string;
  photos: string;
  photosHint: string;
  addPhoto: string;
  takePhoto: string;
  removePhoto: string;
  submit: string;
  submitting: string;
  guestNote: string;
  createAccount: string;
  analysing: string;
  analysingHint: string;
  newDiagnosis: string;
  history: string;
  historyEmpty: string;
  followUpDue: string;
  statuses: Record<'submitted' | 'analysing' | 'completed' | 'failed', string>;
  retry: string;
  confidence: string;
  confidenceLevels: Record<'low' | 'medium' | 'high', string>;
  confidenceExplain: Record<'low' | 'medium' | 'high', string>;
  likelihood: Record<'low' | 'medium' | 'high', string>;
  possibleCauses: string;
  steps: string;
  caution: string;
  questions: string;
  questionsHint: string;
  refine: string;
  safety: string;
  seePro: string;
  seeProBody: string;
  findPro: string;
  share: string;
  shareHint: string;
  /** {summary} and {link} are filled in. */
  shareText: string;
  services: Record<ServiceCategoryId, string>;
  outOfScope: string;
  feedbackQ: string;
  yes: string;
  no: string;
  thanks: string;
  outcomeQ: string;
  outcomeHint: string;
  outcomes: Record<Exclude<OutcomeStatus, 'pending'>, string>;
  outcomeSaved: string;
  change: string;
  deleteSession: string;
  deleteConfirm: string;
  notFound: string;
  errors: Record<DiagnoseErrorCode | 'upload' | 'offline' | 'unknown', string>;
};

const en: Strings = {
  languageLabel: 'Language',
  title: 'Smart Diagnostics',
  subtitle: "Tell us what's wrong. We'll suggest likely causes and safe next steps, and say how sure we are.",
  deviceQuestion: 'What device is it?',
  devices: {
    phone: 'Phone',
    laptop: 'Laptop',
    tablet: 'Tablet',
    desktop: 'Desktop PC',
    tv: 'TV',
    smartwatch: 'Smartwatch',
    router: 'Router / Wi-Fi',
    console: 'Game console',
    audio: 'Speaker / earphones',
    printer: 'Printer',
    other: 'Other',
  },
  brand: 'Brand',
  brandPlaceholder: 'e.g. Tecno, Samsung, HP',
  model: 'Model',
  modelPlaceholder: 'e.g. Spark 20, Galaxy A15',
  problem: "What's the problem?",
  problemPlaceholder: 'What happens, when it started, and anything you have already tried. Error messages help a lot.',
  problemTooShort: 'Please add a little more detail (at least 10 characters).',
  photos: 'Photos or screenshots (optional)',
  photosHint: 'Up to 3. Take a photo with your camera or pick one from your gallery. Show the damage or the error on screen. Avoid photos with personal information.',
  addPhoto: 'From gallery',
  takePhoto: 'Take photo',
  removePhoto: 'Remove photo',
  submit: 'Diagnose my device',
  submitting: 'Sending…',
  guestNote: "You're trying Smart Diagnostics as a guest. Guest results are only kept in this browser.",
  createAccount: 'Sign in or create an account',
  analysing: 'Looking into it…',
  analysingHint: 'This usually takes 10 to 30 seconds.',
  newDiagnosis: 'New diagnosis',
  history: 'Your recent diagnoses',
  historyEmpty: 'No diagnoses yet.',
  followUpDue: 'Did it work? Tell us',
  statuses: { submitted: 'Waiting', analysing: 'Analysing', completed: 'Ready', failed: 'Failed' },
  retry: 'Try again',
  confidence: 'How sure we are',
  confidenceLevels: { low: 'Not sure', medium: 'Fairly sure', high: 'Quite sure' },
  confidenceExplain: {
    low: "We can't tell from what we have. Treat these as ideas to check, not answers.",
    medium: 'These are the likely causes, but others are possible.',
    high: 'The symptoms point clearly to one cause, but we still cannot inspect your device.',
  },
  likelihood: { low: 'Less likely', medium: 'Possible', high: 'Likely' },
  possibleCauses: 'Possible causes',
  steps: 'What to try, in order',
  caution: 'Take care',
  questions: 'This would help us narrow it down',
  questionsHint: 'Add the answers to a new diagnosis for a better result.',
  refine: 'Start again with more detail',
  safety: 'Safety first',
  seePro: 'We recommend a professional',
  seeProBody: 'This likely needs tools, parts or opening the device.',
  findPro: 'Find a professional nearby',
  share: 'Send to WhatsApp',
  shareHint: 'Know someone with a phone or laptop problem? Share TechMtaani\'s free check with them.',
  shareText: 'I used TechMtaani\'s free AI check to find out what\'s wrong with my device: "{summary}"\n\nTry it free and find verified fundis near you: {link}',
  services: {
    'phone-screen-repair': 'Phone screen repair',
    'phone-repair': 'Phone repair',
    'battery-replacement': 'Battery replacement',
    'charging-port-repair': 'Charging port repair',
    'water-damage-repair': 'Water damage repair',
    'laptop-repair': 'Laptop repair',
    'computer-repair': 'Computer repair',
    'software-support': 'Software support',
    'data-recovery': 'Data recovery',
    'networking-internet': 'Wi-Fi and internet',
    'tv-electronics-repair': 'TV and electronics repair',
    'console-repair': 'Console repair',
    'printer-repair': 'Printer repair',
  },
  outOfScope: "This doesn't look like a gadget problem, so we can't help with it here.",
  feedbackQ: 'Was this guidance helpful?',
  yes: 'Yes',
  no: 'No',
  thanks: 'Thanks for telling us.',
  outcomeQ: 'Did this solve your problem?',
  outcomeHint: 'Come back and tell us once you have tried. It helps us improve.',
  outcomes: {
    resolved_self: 'Yes, I fixed it myself',
    resolved_with_provider: 'Yes, a professional fixed it',
    unresolved: 'No, it is still not working',
    abandoned: "I don't need help any more",
  },
  outcomeSaved: 'Saved. Thank you.',
  change: 'Change',
  deleteSession: 'Delete this diagnosis',
  deleteConfirm: 'Tap again to delete',
  notFound: "We couldn't find that diagnosis. It may have been deleted.",
  errors: {
    unauthenticated: 'Please sign in again and retry.',
    not_found: "We couldn't find that diagnosis.",
    suspended: 'Your account is suspended. Contact support.',
    in_progress: 'This is already being analysed.',
    rate_limited: "You've reached today's limit for diagnoses. Create an account or try again tomorrow.",
    busy: 'Smart Diagnostics is very busy today. Please try again later.',
    bad_attachments: 'One of the photos could not be used. Try different photos.',
    ai_failed: "We couldn't analyse this right now. Please try again.",
    not_configured: "Smart Diagnostics isn't set up on this server yet.",
    bad_request: 'Something went wrong with the request.',
    upload: "A photo didn't upload. Check your connection and try again.",
    offline: "You seem to be offline. We'll need a connection to diagnose.",
    unknown: 'Something went wrong. Please try again.',
  },
};

const sw: Strings = {
  languageLabel: 'Lugha',
  title: 'Uchunguzi Mahiri',
  subtitle: 'Tueleze tatizo. Tutapendekeza sababu zinazowezekana na hatua salama, na tukuambie tuna uhakika kiasi gani.',
  deviceQuestion: 'Ni kifaa gani?',
  devices: {
    phone: 'Simu',
    laptop: 'Laptop',
    tablet: 'Tablet',
    desktop: 'Kompyuta ya mezani',
    tv: 'Runinga (TV)',
    smartwatch: 'Saa janja',
    router: 'Router / Wi-Fi',
    console: 'Kifaa cha michezo',
    audio: 'Spika / earphones',
    printer: 'Printa',
    other: 'Kingine',
  },
  brand: 'Chapa',
  brandPlaceholder: 'mf. Tecno, Samsung, HP',
  model: 'Modeli',
  modelPlaceholder: 'mf. Spark 20, Galaxy A15',
  problem: 'Tatizo ni nini?',
  problemPlaceholder: 'Kinachotokea, kilianza lini, na ulichojaribu tayari. Ujumbe wa hitilafu unasaidia sana.',
  problemTooShort: 'Tafadhali ongeza maelezo kidogo (angalau herufi 10).',
  photos: 'Picha au picha za skrini (si lazima)',
  photosHint: 'Hadi 3. Piga picha kwa kamera au uchague kutoka kwenye picha zako. Onyesha uharibifu au hitilafu kwenye skrini. Epuka picha zenye taarifa zako binafsi.',
  addPhoto: 'Chagua picha',
  takePhoto: 'Piga picha',
  removePhoto: 'Ondoa picha',
  submit: 'Chunguza kifaa changu',
  submitting: 'Inatuma…',
  guestNote: 'Unajaribu Uchunguzi Mahiri kama mgeni. Matokeo ya mgeni yanahifadhiwa kwenye kivinjari hiki pekee.',
  createAccount: 'Ingia au fungua akaunti',
  analysing: 'Tunachunguza…',
  analysingHint: 'Kwa kawaida huchukua sekunde 10 hadi 30.',
  newDiagnosis: 'Uchunguzi mpya',
  history: 'Uchunguzi wako wa hivi karibuni',
  historyEmpty: 'Bado hakuna uchunguzi.',
  followUpDue: 'Ilifanya kazi? Tuambie',
  statuses: { submitted: 'Inasubiri', analysing: 'Inachunguzwa', completed: 'Tayari', failed: 'Imeshindikana' },
  retry: 'Jaribu tena',
  confidence: 'Uhakika wetu',
  confidenceLevels: { low: 'Hatuna uhakika', medium: 'Tuna uhakika kiasi', high: 'Tuna uhakika mkubwa' },
  confidenceExplain: {
    low: 'Hatuwezi kujua kutokana na tulichonacho. Chukulia haya kama mawazo ya kuangalia, si majibu.',
    medium: 'Hizi ndizo sababu zinazowezekana zaidi, lakini nyingine pia zinawezekana.',
    high: 'Dalili zinaelekeza wazi kwa sababu moja, lakini bado hatuwezi kukagua kifaa chako.',
  },
  likelihood: { low: 'Haiwezekani sana', medium: 'Inawezekana', high: 'Inawezekana zaidi' },
  possibleCauses: 'Sababu zinazowezekana',
  steps: 'Cha kujaribu, kwa mpangilio',
  caution: 'Kuwa mwangalifu',
  questions: 'Hii itatusaidia kupunguza uwezekano',
  questionsHint: 'Ongeza majibu kwenye uchunguzi mpya ili upate matokeo bora.',
  refine: 'Anza tena kwa maelezo zaidi',
  safety: 'Usalama kwanza',
  seePro: 'Tunapendekeza fundi',
  seeProBody: 'Huenda hili linahitaji vifaa, vipuri au kufungua kifaa.',
  findPro: 'Tafuta fundi karibu nawe',
  share: 'Tuma kwa WhatsApp',
  shareHint: 'Unajua mtu mwenye shida ya simu au laptop? Mtumie check ya bure ya TechMtaani.',
  shareText: 'Nimetumia check ya bure ya AI ya TechMtaani kujua shida ya kifaa changu: "{summary}"\n\nJaribu bure na upate mafundi waliothibitishwa karibu nawe: {link}',
  services: {
    'phone-screen-repair': 'Kurekebisha skrini ya simu',
    'phone-repair': 'Kurekebisha simu',
    'battery-replacement': 'Kubadilisha betri',
    'charging-port-repair': 'Kurekebisha sehemu ya kuchaji',
    'water-damage-repair': 'Uharibifu wa maji',
    'laptop-repair': 'Kurekebisha laptop',
    'computer-repair': 'Kurekebisha kompyuta',
    'software-support': 'Msaada wa programu',
    'data-recovery': 'Kurejesha data',
    'networking-internet': 'Wi-Fi na intaneti',
    'tv-electronics-repair': 'Kurekebisha TV na vifaa vya umeme',
    'console-repair': 'Kurekebisha kifaa cha michezo',
    'printer-repair': 'Kurekebisha printa',
  },
  outOfScope: 'Hili halionekani kuwa tatizo la kifaa, kwa hivyo hatuwezi kusaidia hapa.',
  feedbackQ: 'Je, mwongozo huu umesaidia?',
  yes: 'Ndiyo',
  no: 'Hapana',
  thanks: 'Asante kwa kutuambia.',
  outcomeQ: 'Je, hili limetatua tatizo lako?',
  outcomeHint: 'Rudi utuambie ukishajaribu. Inatusaidia kuboresha.',
  outcomes: {
    resolved_self: 'Ndiyo, nimelitatua mwenyewe',
    resolved_with_provider: 'Ndiyo, fundi alilitatua',
    unresolved: 'Hapana, bado haifanyi kazi',
    abandoned: 'Sihitaji msaada tena',
  },
  outcomeSaved: 'Imehifadhiwa. Asante.',
  change: 'Badilisha',
  deleteSession: 'Futa uchunguzi huu',
  deleteConfirm: 'Gusa tena kufuta',
  notFound: 'Hatukupata uchunguzi huo. Huenda umefutwa.',
  errors: {
    unauthenticated: 'Tafadhali ingia tena kisha ujaribu.',
    not_found: 'Hatukupata uchunguzi huo.',
    suspended: 'Akaunti yako imesimamishwa. Wasiliana na msaada.',
    in_progress: 'Hili tayari linachunguzwa.',
    rate_limited: 'Umefikia kikomo cha leo. Fungua akaunti au jaribu tena kesho.',
    busy: 'Uchunguzi Mahiri una shughuli nyingi leo. Tafadhali jaribu baadaye.',
    bad_attachments: 'Picha moja haikuweza kutumika. Jaribu picha nyingine.',
    ai_failed: 'Hatukuweza kuchunguza hili sasa hivi. Tafadhali jaribu tena.',
    not_configured: 'Uchunguzi Mahiri bado haujawekwa kwenye seva hii.',
    bad_request: 'Kuna hitilafu kwenye ombi.',
    upload: 'Picha haikupakiwa. Angalia muunganisho wako na ujaribu tena.',
    offline: 'Inaonekana huna mtandao. Tunahitaji muunganisho ili kuchunguza.',
    unknown: 'Kuna hitilafu. Tafadhali jaribu tena.',
  },
};

export const STRINGS: Record<Locale, Strings> = { 'en-KE': en, 'sw-KE': sw };
export type { Strings };
