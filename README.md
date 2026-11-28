# TechMall

**The Technology Destination.** Diagnose gadget problems, find nearby technology professionals, discover products, learn, and bring tech businesses onto one platform.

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
3. In **Authentication > Sign-in method**, enable **Email/Password** and **Google**.
4. Add your dev and Vercel domains under **Authentication > Settings > Authorized domains**.

Never commit `.env.local`. On Vercel, set the same `VITE_FIREBASE_*` variables in the project's environment settings.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Type-check only |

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

## Local emulators

`firebase.json` points at the rules files in the repo root. To run fully offline:

```bash
npx firebase-tools emulators:start --only auth,firestore,storage --project demo-techmall
# .env.local: VITE_FIREBASE_PROJECT_ID=demo-techmall, VITE_USE_FIREBASE_EMULATORS=true, other values any placeholder
npm run dev
```

## Deploy

`vercel.json` rewrites all paths to `index.html` so client-side routes work on Vercel.
