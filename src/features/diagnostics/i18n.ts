import type { DeviceCategoryId, DiagnoseErrorCode, Intent, Locale, OutcomeStatus, ServiceCategoryId, Verdict } from '../../../shared/diagnostics';

/**
 * Copy for asking about a gadget, in English and Kiswahili.
 * Guess: the Kiswahili was written without a native-speaker review. Please have it
 * checked before the pilot.
 */

type NonProblem = Exclude<Intent, 'problem'>;

type Strings = {
  doorsLabel: string;
  /** The four ways in. `submit` is the button, `question` labels the text box. */
  intents: Record<Intent, { title: string; hint: string; question: string; placeholder: string; submit: string }>;
  tapAnswer: string;
  /** Asked when someone sends only a photo to "What does this mean?". */
  photoOnlyQuestion: string;
  verdicts: Record<NonProblem, Record<Verdict, string>>;
  findings: Record<NonProblem, string>;
  nextSteps: Record<NonProblem, string>;
  findingStatus: Record<Verdict, string>;
  seeProBuying: string;
  shopTitle: string;
  shopBody: string;
  shopCta: string;
  replaceTitle: string;
  sellBody: string;
  sellCta: string;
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
  shareTitle: string;
  /** What others will and will not see. */
  sharePrivacy: string;
  shareMake: string;
  shareMaking: string;
  shareReady: string;
  shareCopy: string;
  shareCopied: string;
  sharePreview: string;
  shareStop: string;
  shareFailed: string;
  sharedTitle: string;
  sharedSubtitle: string;
  sharedCta: string;
  sharedInviteTitle: string;
  sharedInviteBody: string;
  sharedGone: string;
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
  doorsLabel: 'What do you want to know?',
  intents: {
    problem: {
      title: "Something's wrong",
      hint: 'Find the cause and the fix',
      question: "What's the problem?",
      placeholder: 'What happens, when it started, and anything you have already tried. Error messages help a lot.',
      submit: 'Find the cause',
    },
    health: {
      title: 'Check its health',
      hint: 'Battery, storage, heat, speed',
      question: 'Anything else we should know?',
      placeholder: 'e.g. I use it for M-Pesa and TikTok all day, and charge it overnight.',
      submit: 'Check its health',
    },
    meaning: {
      title: 'What does this mean?',
      hint: 'A message, setting or light',
      question: 'What do you see?',
      placeholder: 'e.g. My iPhone says battery health 76%. Or send a screenshot below.',
      submit: 'Explain it',
    },
    buying: {
      title: 'Before I buy',
      hint: 'Check a gadget before you pay',
      question: 'What did the seller tell you? Anything that worries you?',
      placeholder: 'e.g. He says it is ex-UK and the screen was changed once.',
      submit: 'Check before I pay',
    },
  },
  tapAnswer: 'Answer at least one question, or tell us about the gadget.',
  photoOnlyQuestion: 'What does this mean?',
  verdicts: {
    health: { good: 'In good shape', watch: 'Keep an eye on it', act: 'Needs attention', unknown: "We can't tell yet" },
    meaning: { good: 'Nothing to worry about', watch: 'Worth watching', act: 'Act on this', unknown: "We can't tell yet" },
    buying: { good: 'Looks good so far', watch: 'Check before you pay', act: "Don't pay yet", unknown: "We can't tell yet" },
  },
  findings: { health: 'What we looked at', meaning: 'More about it', buying: 'Good signs and warning signs' },
  nextSteps: { health: 'What to do next', meaning: 'What to do about it', buying: 'Check these before you pay' },
  findingStatus: { good: 'Good', watch: 'Watch', act: 'Act now', unknown: 'Not known' },
  seeProBuying: 'A fundi can look at it with you before you pay.',
  shopTitle: 'Still looking?',
  shopBody: 'See phones, laptops and accessories from sellers on TechMtaani.',
  shopCta: 'Browse the Marketplace',
  replaceTitle: 'It may be time for another one',
  sellBody: 'In good shape and thinking of an upgrade? List this one for free.',
  sellCta: 'Sell it on TechMtaani',
  languageLabel: 'Language',
  title: 'Ask about your gadget',
  subtitle: "Is it healthy? What does that message mean? What's wrong with it? Get a clear answer, and we say how sure we are.",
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
  problem: 'What do you want to know?',
  problemPlaceholder: 'e.g. What does 76% battery health mean? Why is my laptop slow? Is this phone worth buying?',
  problemTooShort: 'Please add a little more detail (at least 10 characters).',
  photos: 'Photos or screenshots (optional)',
  photosHint: 'Up to 3. Take a photo with your camera or pick one from your gallery. Show the screen, message or damage. Avoid photos with personal information.',
  addPhoto: 'From gallery',
  takePhoto: 'Take photo',
  removePhoto: 'Remove photo',
  submit: 'Get an answer',
  submitting: 'Sending…',
  guestNote: "You're asking as a guest. Guest answers are only kept in this browser.",
  createAccount: 'Sign in or create an account',
  analysing: 'Looking into it…',
  analysingHint: 'This usually takes 10 to 30 seconds.',
  newDiagnosis: 'Ask another question',
  history: 'Your recent questions',
  historyEmpty: 'No questions yet.',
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
  questions: 'This would help us give a better answer',
  questionsHint: 'Ask again and add these details.',
  refine: 'Ask again with more detail',
  safety: 'Safety first',
  seePro: 'We recommend a professional',
  seeProBody: 'This likely needs tools, parts or opening the device.',
  findPro: 'Find a professional nearby',
  share: 'Send to WhatsApp',
  shareTitle: 'Share this answer',
  sharePrivacy: 'Anyone with the link can see your gadget and this answer. Your name, your question and your photos stay private. Read the answer first, in case it repeats something personal.',
  shareMake: 'Make a link to share',
  shareMaking: 'Making your link...',
  shareReady: 'Your link is ready',
  shareCopy: 'Copy link',
  shareCopied: 'Copied',
  sharePreview: 'See what others see',
  shareStop: 'Stop sharing',
  shareFailed: "That didn't work. Check your internet and try again.",
  sharedTitle: 'A gadget question, answered',
  sharedSubtitle: 'Someone asked TechMtaani and shared the answer.',
  sharedCta: 'Ask about your gadget',
  sharedInviteTitle: 'What about your gadget?',
  sharedInviteBody: 'Ask TechMtaani anything about it. It is free, and you do not need an account.',
  sharedGone: 'This answer is no longer shared. You can still ask your own question for free.',
  shareText: 'I asked TechMtaani about my gadget: "{summary}"\n\nSee the full answer and ask about yours for free: {link}',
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
  outOfScope: "This doesn't look like a question about a gadget, so we can't help with it here.",
  feedbackQ: 'Was this answer helpful?',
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
  deleteSession: 'Delete this question',
  deleteConfirm: 'Tap again to delete',
  notFound: "We couldn't find that answer. It may have been deleted.",
  errors: {
    unauthenticated: 'Please sign in again and retry.',
    not_found: "We couldn't find that question.",
    suspended: 'Your account is suspended. Contact support.',
    in_progress: 'We are already working on this.',
    rate_limited: "You've reached today's limit for questions. Create an account or try again tomorrow.",
    busy: 'TechMtaani is very busy today. Please try again later.',
    bad_attachments: 'One of the photos could not be used. Try different photos.',
    ai_failed: "We couldn't answer this right now. Please try again.",
    not_configured: "Asking questions isn't set up on this server yet.",
    bad_request: 'Something went wrong with the request.',
    upload: "A photo didn't upload. Check your connection and try again.",
    offline: "You seem to be offline. We need a connection to answer.",
    unknown: 'Something went wrong. Please try again.',
  },
};

const sw: Strings = {
  doorsLabel: 'Unataka kujua nini?',
  intents: {
    problem: {
      title: 'Kuna tatizo',
      hint: 'Jua chanzo na suluhisho',
      question: 'Tatizo ni nini?',
      placeholder: 'Kinachotokea, kilianza lini, na ulichojaribu tayari. Ujumbe wa hitilafu unasaidia sana.',
      submit: 'Tafuta chanzo',
    },
    health: {
      title: 'Angalia afya yake',
      hint: 'Betri, storage, joto, kasi',
      question: 'Kuna kingine tunachopaswa kujua?',
      placeholder: 'mf. Naitumia kwa M-Pesa na TikTok siku nzima, na naichaji usiku kucha.',
      submit: 'Angalia afya yake',
    },
    meaning: {
      title: 'Hii inamaanisha nini?',
      hint: 'Ujumbe, mpangilio au taa',
      question: 'Unaona nini?',
      placeholder: 'mf. iPhone yangu inasema battery health 76%. Au tuma picha ya skrini hapa chini.',
      submit: 'Nieleze',
    },
    buying: {
      title: 'Kabla sijanunua',
      hint: 'Kagua kifaa kabla ya kulipa',
      question: 'Muuzaji alikuambia nini? Kuna kinachokutia wasiwasi?',
      placeholder: 'mf. Anasema ni ex-UK na skrini ilibadilishwa mara moja.',
      submit: 'Kagua kabla ya kulipa',
    },
  },
  tapAnswer: 'Jibu angalau swali moja, au tueleze kuhusu kifaa.',
  photoOnlyQuestion: 'Hii inamaanisha nini?',
  verdicts: {
    health: { good: 'Kiko katika hali nzuri', watch: 'Endelea kukiangalia', act: 'Kinahitaji kushughulikiwa', unknown: 'Bado hatuwezi kujua' },
    meaning: { good: 'Hakuna cha kuhofia', watch: 'Inafaa kufuatiliwa', act: 'Chukua hatua', unknown: 'Bado hatuwezi kujua' },
    buying: { good: 'Kinaonekana kizuri hadi sasa', watch: 'Kagua kabla ya kulipa', act: 'Usilipe bado', unknown: 'Bado hatuwezi kujua' },
  },
  findings: { health: 'Tulichoangalia', meaning: 'Maelezo zaidi', buying: 'Dalili nzuri na za tahadhari' },
  nextSteps: { health: 'Cha kufanya sasa', meaning: 'Cha kufanya', buying: 'Kagua haya kabla ya kulipa' },
  findingStatus: { good: 'Nzuri', watch: 'Angalia', act: 'Chukua hatua', unknown: 'Haijulikani' },
  seeProBuying: 'Fundi anaweza kukikagua pamoja nawe kabla ya kulipa.',
  shopTitle: 'Bado unatafuta?',
  shopBody: 'Tazama simu, laptop na vifaa kutoka kwa wauzaji wa TechMtaani.',
  shopCta: 'Tazama sokoni',
  replaceTitle: 'Huenda ni wakati wa kupata kingine',
  sellBody: 'Kiko katika hali nzuri na unafikiria kubadilisha? Kiuze hapa bila malipo.',
  sellCta: 'Kiuze TechMtaani',
  languageLabel: 'Lugha',
  title: 'Uliza kuhusu kifaa chako',
  subtitle: 'Je, kiko sawa? Ujumbe huo unamaanisha nini? Kina tatizo gani? Pata jibu wazi, na tukuambie tuna uhakika kiasi gani.',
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
  problem: 'Unataka kujua nini?',
  problemPlaceholder: 'mf. Battery health 76% inamaanisha nini? Mbona laptop yangu ni polepole? Simu hii inafaa kununua?',
  problemTooShort: 'Tafadhali ongeza maelezo kidogo (angalau herufi 10).',
  photos: 'Picha au picha za skrini (si lazima)',
  photosHint: 'Hadi 3. Piga picha kwa kamera au uchague kutoka kwenye picha zako. Onyesha skrini, ujumbe au uharibifu. Epuka picha zenye taarifa zako binafsi.',
  addPhoto: 'Chagua picha',
  takePhoto: 'Piga picha',
  removePhoto: 'Ondoa picha',
  submit: 'Pata jibu',
  submitting: 'Inatuma…',
  guestNote: 'Unauliza kama mgeni. Majibu ya mgeni yanahifadhiwa kwenye kivinjari hiki pekee.',
  createAccount: 'Ingia au fungua akaunti',
  analysing: 'Tunachunguza…',
  analysingHint: 'Kwa kawaida huchukua sekunde 10 hadi 30.',
  newDiagnosis: 'Uliza swali lingine',
  history: 'Maswali yako ya hivi karibuni',
  historyEmpty: 'Bado hakuna maswali.',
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
  questions: 'Hii itatusaidia kukupa jibu bora',
  questionsHint: 'Uliza tena na uongeze maelezo haya.',
  refine: 'Uliza tena kwa maelezo zaidi',
  safety: 'Usalama kwanza',
  seePro: 'Tunapendekeza fundi',
  seeProBody: 'Huenda hili linahitaji vifaa, vipuri au kufungua kifaa.',
  findPro: 'Tafuta fundi karibu nawe',
  share: 'Tuma kwa WhatsApp',
  shareTitle: 'Shiriki jibu hili',
  sharePrivacy: 'Yeyote mwenye link ataona kifaa chako na jibu hili. Jina lako, swali lako na picha zako zitabaki siri. Soma jibu kwanza, isije likawa limerudia jambo lako la binafsi.',
  shareMake: 'Tengeneza link ya kushiriki',
  shareMaking: 'Tunatengeneza link...',
  shareReady: 'Link yako iko tayari',
  shareCopy: 'Nakili link',
  shareCopied: 'Imenakiliwa',
  sharePreview: 'Ona wanachoona wengine',
  shareStop: 'Acha kushiriki',
  shareFailed: 'Haikufaulu. Angalia intaneti yako ujaribu tena.',
  sharedTitle: 'Swali la kifaa, limejibiwa',
  sharedSubtitle: 'Mtu aliuliza TechMtaani na akashiriki jibu.',
  sharedCta: 'Uliza kuhusu kifaa chako',
  sharedInviteTitle: 'Na kifaa chako je?',
  sharedInviteBody: 'Uliza TechMtaani chochote kukihusu. Ni bure, na huhitaji akaunti.',
  sharedGone: 'Jibu hili halishirikiwi tena. Bado unaweza kuuliza swali lako bure.',
  shareText: 'Nimeuliza TechMtaani kuhusu kifaa changu: "{summary}"\n\nOna jibu kamili na uulize kuhusu chako bure: {link}',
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
  outOfScope: 'Hili halionekani kuwa swali kuhusu kifaa, kwa hivyo hatuwezi kusaidia hapa.',
  feedbackQ: 'Je, jibu hili limesaidia?',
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
  deleteSession: 'Futa swali hili',
  deleteConfirm: 'Gusa tena kufuta',
  notFound: 'Hatukupata jibu hilo. Huenda limefutwa.',
  errors: {
    unauthenticated: 'Tafadhali ingia tena kisha ujaribu.',
    not_found: 'Hatukupata swali hilo.',
    suspended: 'Akaunti yako imesimamishwa. Wasiliana na msaada.',
    in_progress: 'Tayari tunalishughulikia.',
    rate_limited: 'Umefikia kikomo cha leo. Fungua akaunti au jaribu tena kesho.',
    busy: 'TechMtaani ina shughuli nyingi leo. Tafadhali jaribu baadaye.',
    bad_attachments: 'Picha moja haikuweza kutumika. Jaribu picha nyingine.',
    ai_failed: 'Hatukuweza kujibu hili sasa hivi. Tafadhali jaribu tena.',
    not_configured: 'Huduma ya maswali bado haijawekwa kwenye seva hii.',
    bad_request: 'Kuna hitilafu kwenye ombi.',
    upload: 'Picha haikupakiwa. Angalia muunganisho wako na ujaribu tena.',
    offline: 'Inaonekana huna mtandao. Tunahitaji muunganisho ili kujibu.',
    unknown: 'Kuna hitilafu. Tafadhali jaribu tena.',
  },
};

export const STRINGS: Record<Locale, Strings> = { 'en-KE': en, 'sw-KE': sw };
export type { Strings };
