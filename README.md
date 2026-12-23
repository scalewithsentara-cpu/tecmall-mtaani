# TechMtaani

**Fix faster. Buy smarter. Sell easier.** Diagnose gadget problems, find nearby technology professionals, discover products, learn, and bring tech businesses onto one platform.

This is the Phase 1 foundation: React + Vite + Tailwind, Firebase Authentication, the brand design system and a mobile-first app shell with routes for every pillar.

## Quick start

```bash
npm install
cp .env.example .env.local   # then fill in your Firebase web app config
npm run dev
```

The app runs without Firebase config (a yellow banner says so), but sign-in stays disabled until `.env.local` is filled in.

### Firebase setup

1. Create a project in the [Firebase console](https://console.firebase.google.com/).
2. Add a **Web app** and copy its config values into `.env.local`.
3. In **Authentication > Sign-in method**, enable **Email/Password**, **Google** and **Anonymous** (guests trying Smart Diagnostics).
4. Add your dev and Vercel domains under **Authentication > Settings > Authorized domains**.

Never commit `.env.local`. The live project's public web config (techmall-9d627) is built into `src/lib/firebase.ts`, so Vercel needs no `VITE_FIREBASE_*` variables; set them only to point a build at another Firebase project.

### Live deployment

Vercel project `tecmall-mtaani` (team `tecmtaani`) deploys every push to `main`. It needs three server-only variables, set in Vercel under Settings > Environment Variables: `ANTHROPIC_API_KEY` (Claude, for diagnoses), `GEMINI_API_KEY` (instant replies to enquiries) and `FIREBASE_SERVICE_ACCOUNT` (the whole service account JSON). The site is served at https://techmtaani.online (and www), with tecmall-mtaani.vercel.app still working; every one of these domains must be listed in Firebase Authentication's authorized domains.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Type-check the app and the server functions |
| `npm test` | Unit tests (no network) |
| `npm run test:emulators` | Server tests against the Firebase emulators (needs Java and `npm install` in `tests/rules`) |

## Structure

```
src/
  app/            router and navigation config
  components/     shared layout (TopBar, BottomNav, AppShell) and UI pieces
  features/       one folder per domain, kept separate on purpose
    auth/         AuthProvider, sign-in page, route guard, roles
    diagnostics/  Smart Diagnostics (Phase 2, priority 1)
    nearby/       Nearby Services (Phase 2, priority 2)
    marketplace/  Marketplace (Phase 3)
    intelligence/ Technology Intelligence (Phase 3)
    business/     Business Hub (Phase 3)
    account/      signed-in user's account page
  lib/firebase.ts Firebase initialisation from env vars
  index.css       Tailwind v4 theme tokens (brand colours, Outfit font)
```

## Design system

| Token | Value | Use |
| --- | --- | --- |
| `brand-blue` | `#075BFF` | Primary actions, active states |
| `brand-yellow` | `#FFD43B` | Accent, highlights, Business Hub entry |
| `brand-navy` | `#10234A` | Anchor surfaces, text |
| `surface` | `#EEF3FB` | Tinted page background (avoids all-white layouts) |

Font: **Outfit** (Google Fonts). Shared component classes: `btn-primary`, `btn-accent`, `btn-ghost`, `card`, `input`.

## Navigation

Following section 7 of the handoff brief: the mobile bottom bar (and desktop top bar) holds **Home, Diagnostics, Nearby, Marketplace, Learn**. **Business Hub** has its own dedicated entry button in the header, and **Support Center** is reachable from the header icon.

## Users and roles

Roles follow `docs/data-model.md` section 2. Each person has a `users/{uid}` document with a `roles` list (always includes `user`; can also hold `provider`, `seller`, `business`, `admin`) and a `status` of `active` or `suspended`.

- `AuthProvider` subscribes to that document and exposes `roles`, `status` and `hasRole()`.
- On first sign-in the app creates the document with exactly `displayName`, `photoURL`, `roles: ['user']`, `status: 'active'`, `createdAt`, `updatedAt` (see `src/features/auth/userProfile.ts`), which is what the security rules accept.
- `signInAnonymously()` gives guest access, intended for trying Smart Diagnostics before signing up.

This only shapes the UI. Enforcement lives in `firestore.rules` and `storage.rules`.

## Smart Diagnostics

The first pillar (brief 2.1). A person picks a device, describes the problem and can add up to 3 photos or screenshots. Claude suggests possible causes, each with a likelihood, safe steps in order, a confidence level, questions that would narrow it down, and whether to see a professional. Guests can try it: the app signs them in anonymously.

```
browser                          Vercel function api/diagnose.ts            Claude
  upload photos → Storage
  create diagnosticSessions/{id}  (status: submitted, checked by rules)
  POST /api/diagnose {id} ──────▶ verify ID token, check owner + daily quota,
                                  status → analysing, load photos ─────────▶
                                  check and clean the answer      ◀─────────
                                  write result, status → completed,
  onSnapshot shows the result ◀── followUpAt = +24h
  "Was it helpful?" / "Did it solve it?" → feedback / outcome (SAO)
```

- The server is the only writer of `status` and `result`; the rules stop clients from faking a diagnosis.
- Honesty is enforced in code as well as the prompt: no causes means low confidence, "high" needs a high-likelihood cause, a safety warning forces a professional recommendation, and the disclaimer is always ours, not the model's.
- English and Kiswahili: the page has a language switch, and the session `locale` tells Claude which to answer in.
- Daily limits per person (guests 3, accounts 10) and across everyone (1000) keep the Claude bill bounded. Counters live in `rateLimits`, which clients cannot touch.

**Setup:** add the server-only variables from `.env.example` (`ANTHROPIC_API_KEY`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, ...) to `.env.local` for local work and to the Vercel project for deploys. Enable **Anonymous** sign-in in Firebase Authentication for guest access. `npm run dev` serves `/api/diagnose` locally, so the Vercel CLI is not needed.

**Try it without a key:** run the emulators, set `DIAGNOSE_FAKE_AI=true` and `FIREBASE_PROJECT_ID=demo-techmall` in `.env.local`, and the server answers with a canned diagnosis. This only works with the emulators.

## Local emulators

`firebase.json` points at the rules files in the repo root. To run fully offline:

```bash
npx firebase-tools emulators:start --only auth,firestore,storage --project demo-techmall
# .env.local: VITE_FIREBASE_PROJECT_ID=demo-techmall, VITE_USE_FIREBASE_EMULATORS=true, other values any placeholder
npm run dev
```

## Deploy

`vercel.json` rewrites all paths except `/api/*` to `index.html` so client-side routes work on Vercel. Files in `api/` deploy as Vercel Functions.

**Firestore rules deploy with the code.** On Vercel production builds, `scripts/sync-firebase-rules.mjs` (the last step of `npm run build`) publishes `firestore.rules` with the `FIREBASE_SERVICE_ACCOUNT` credentials if they differ from the live rules, then records the hash in `config/public.firestoreRules.sha256`. It never fails the build; check that field, or the build log line starting `[sync-firebase-rules]`, to confirm. Indexes are not synced: the app's queries avoid composite indexes where it can (enquiry lists sort on the device).

## Repair shops and enquiries (Nearby Services)

- `/nearby/my-shop`: a signed-in (non-guest) account adds the `provider` role, creates `providers/{uid}` (map pin via Leaflet + OpenStreetMap, area, services, visit radius, phone, WhatsApp, hours), then manages services (show/hide = `active`/`paused`) and its enquiry inbox.
- `/nearby/shop/:id`: public shop page with Call, WhatsApp and an enquiry form. Guests can enquire (anonymous sign-in). `?from=<diagnosis id>` attaches the Smart Diagnostics session and records `outcome.providerId/enquiryId` on it.
- `/enquiries`: both sides' conversations. When the customer says the shop fixed it, a linked diagnosis becomes `resolved_with_provider` (SAO).
- Alerts: free Web Push (`api/push.ts`, `public/sw.js`). The server makes its own VAPID keys on first use and keeps them, device subscriptions and the last alert per enquiry in server-only collections (`pushKeys`, `pushSubscriptions`, `pushLog`). On iPhone, push only works once the site is added to the Home Screen. No email or SMS yet.
- Shops can add brands they work on (`providers.brands`), a logo and up to 6 photos (`api/provider-images.ts`, Vercel Blob), and saved quick replies (`providers/{uid}/private/settings`, owner only).
- Guests keep their enquiries and diagnoses: signing up links the guest account (same uid); signing in to an existing account calls `api/merge-guest.ts`, which moves them over.

