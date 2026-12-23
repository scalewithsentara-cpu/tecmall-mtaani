# TechMtaani data model and access rules

Status: proposal for review · Phase 1 (Foundation) · Source: *TechMall Greenfield Development Handoff* (the brief's original name for the product)

This document defines the Cloud Firestore data model, the Cloud Storage layout, and the security rules that enforce role permissions on the server. The rules live in [`firestore.rules`](../firestore.rules) and [`storage.rules`](../storage.rules), the query indexes in [`firestore.indexes.json`](../firestore.indexes.json), and the rules tests in [`tests/rules/`](../tests/rules/).

Anything the brief does not decide is marked **Guess:**. Those are the places to push back.

---

## 1. Principles

1. **Deny by default.** Every collection is listed in the rules. Anything not listed is refused.
2. **Permissions are enforced in the database, not the UI.** The brief requires role checks "at the backend and database levels". Every check in this document is in the rules and covered by a test.
3. **The platform owns trust fields.** Verification status, moderation status, AI diagnosis results and audit ids can only be written by an admin (through the rules) or by the server (Admin SDK). Owners can never mark themselves verified or un-remove a listing.
4. **Pillars stay separate.** Each pillar has its own top-level collections. They connect through ids (an enquiry can point to a diagnostic session, a provider can belong to a business), never through shared documents.
5. **Measure assistance, not clicks.** Outcome fields for Successful Assistance Outcomes (SAO) are part of the model from day one (section 5).

### Who writes what

| Writer | How | Used for |
|---|---|---|
| Client (React app) | Firebase JS SDK, checked by rules | Profiles, listings, enquiries, diagnostic submissions, outcomes, admin actions |
| Server | Firebase Admin SDK, bypasses rules | AI analysis results, notifications, metric aggregation, account deletion |

**Decided with Smart Diagnostics:** Vercel functions (`api/`). **Original guess:** the server is a set of Vercel serverless functions (the brief hosts on Vercel and needs somewhere private to hold the Gemini key). Firebase Cloud Functions would work equally well; the data model does not change either way. The app scaffolding thread should settle this.

---

## 2. Roles

The brief names five roles. They are stored as a list on the user's own document, so one person can hold several (a technician who also sells refurbished phones is both `provider` and `seller`).

| Role | Stored as | How someone gets it | What it unlocks |
|---|---|---|---|
| General user | `user` | Everyone, at sign-up | Diagnostics, enquiries, reports, own account |
| Service provider | `provider` | Self-service | `providers/{uid}` profile and personal `services` |
| Marketplace seller | `seller` | Self-service | `sellers/{uid}` profile and personal `listings` |
| Business account | `business` | Self-service | Creating `businesses`, business-owned services and listings |
| Administrator | `admin` | Granted by another admin, audited | Everything in the Admin Control Centre |

**Guess:** the three participant roles are self-service. Signing up as a provider is low-risk because trust comes from **verification**, which only an admin can grant. Making roles admin-approved would slow the pilot without making anything safer. If you want a gate, change one line in `selfServiceRoles()`.

**Guess:** roles are read from `users/{uid}.roles` with a rules `get()` rather than from Auth custom claims. This keeps one visible source of truth that the Admin Control Centre can edit without a server call, and means a role change takes effect immediately instead of after a token refresh. The cost is one cached document read per request, which is free within the same request. If read costs ever matter, custom claims can be mirrored from this field by the server.

**Bootstrapping the first admin:** add `admin` to your own `roles` list in the Firebase console. After that, admins grant admin through the app.

**Account status:** `status` is `active` or `suspended`. A suspended account keeps read access to its own data but cannot write anywhere, upload files, or act as an admin. Only an admin can change status, and the change is audited.

**Anonymous users. Guess:** Firebase anonymous sign-in is allowed so people can try Smart Diagnostics before creating an account, since Diagnostics is the first validation engine. Anonymous users can only hold the `user` role, so they cannot publish anything. Linking an anonymous account to email or phone keeps the same uid and history.

---

## 3. Collections

Field types use Firestore names. `ts` is a server timestamp. Fields marked *server* are written only by the Admin SDK; *admin* only by an admin through the rules.

```
users/{uid}
  notifications/{id}
providers/{uid}            sellers/{uid}            businesses/{businessId}
services/{serviceId}       listings/{listingId}
diagnosticSessions/{sessionId}
enquiries/{enquiryId}
  messages/{messageId}
articles/{articleId}       categories/{categoryId}
reports/{reportId}         auditLogs/{logId}
config/{configId}          metrics/{...}          rateLimits/{id}
```

### 3.1 `users/{uid}` — account (private)

| Field | Type | Notes |
|---|---|---|
| `displayName` | string ≤80 | |
| `photoURL` | string | |
| `roles` | array<string> | Always contains `user`. See section 2 |
| `status` | `active` \| `suspended` | *admin* |
| `createdAt`, `updatedAt` | ts | |
| `lastAuditLogId` | string | *admin*, see section 6 |

Only the owner and admins can read it. Public-facing names, photos and contact details live on the provider, seller and business profiles, so nothing private leaks through a directory listing. Email and phone stay in Firebase Auth.

### 3.2 `providers/{uid}` — service provider profile (Nearby Services)

The document id is the owner's uid, so each person has at most one provider profile.

| Field | Type | Notes |
|---|---|---|
| `ownerUid` | string | = document id |
| `displayName`, `headline`, `bio`, `photoURL` | string | |
| `serviceCategoryIds` | array<string> ≤20 | ids from `categories` with `kind: service` |
| `serviceModes` | array | `walk_in`, `home_visit`, `remote` |
| `serviceRadiusKm` | number | how far they travel for home visits |
| `location` | map | `geo` (geopoint), `geohash`, `area`, `city`, `country`, `address` |
| `contact` | map | `phone`, `whatsapp`, `email`, `website` (public) |
| `hours` | map | e.g. `{ mon: "08:00-18:00" }` |
| `businessId` | string \| null | if they work for a business on TechMtaani |
| `published` | bool | owner's on/off switch |
| `verification` | map | `status`: `unverified` → `pending` → `verified` \| `rejected`; `requestedAt`, `reviewedBy`, `reviewedAt`, `note` |
| `partners` | string[] | partner associations the shop belongs to, only `'bnak'` today. Admin-only, with an audit log (`adminPartnersOk`); shows a "BNAK Member" tag on the shop's pages. Also on `sellers`. |
| `moderation` | map | *admin*. `status`: `ok` \| `suspended` \| `removed`; `reason` |
| `searchTokens` | array<string> ≤60 | lowercase words and prefixes, see section 7.2 |
| `stats` | map | *server*. `enquiries`, `successfulConnections`, `avgRating` |
| `createdAt`, `updatedAt` | ts | |

**Public visibility:** a profile is public when `published == true` and `moderation.status == 'ok'`. Public queries must include both filters, or Firestore refuses them.

**Guess:** unverified providers are still listed, with verification shown as a badge and offered as a filter. Hiding everyone until an admin reviews them would leave the directory empty during the pilot. Changing this means adding `verification.status == 'verified'` to the public read rule.

**Verification flow:** the owner can only move `verification` from `unverified` or `rejected` to `{ status: 'pending', requestedAt }`, typically after uploading documents to `verification/{uid}/` in Storage. An admin then sets `verified` or `rejected`, with an audit log.

### 3.3 `sellers/{uid}` — marketplace seller profile

Same shape and rules as providers, without the service fields: `ownerUid`, `displayName`, `bio`, `logoURL`, `location`, `contact`, `businessId`, `published`, `verification`, `moderation`, `stats`, timestamps.

Shares the provider's business details (`headline`, `photoURL`, `photoUrls`, `contact`, `hours`, `brands`, `searchTokens`) plus `productCategoryIds` (≤20) and `delivery` (bool). Both profiles carry `offers` (`['repairs']`, `['sales']` or both). A business that repairs and sells has both `providers/{uid}` and `sellers/{uid}`; the Business Hub (`/business`) edits them as one, and a profile for something the business stopped doing is kept but unpublished. Quick replies live at `providers/{uid}/private/settings` for either role. Sellers manage their own `listings` (ownerType `seller`); listing photos (`imageUrls`) are written only by `/api/listing-images`, which accepts admins (audited) and the listing's owner.

### 3.4 `businesses/{businessId}` — Business Hub

| Field | Type | Notes |
|---|---|---|
| `ownerUid` | string | the account that registered it |
| `memberUids` | array<string> ≤20 | includes the owner. Members can manage content, listings and enquiries |
| `name`, `description`, `logoURL`, `website` | string | |
| `kinds` | array | `services`, `products` |
| `registrationNumber` | string | shown to admins for verification |
| `location`, `contact`, `hours` | map | as providers |
| `published`, `verification`, `moderation`, `searchTokens`, `stats` | | as providers |
| timestamps | ts | |

Only the owner can change `memberUids`, and the owner can never be removed. **Guess:** two levels (owner and member) are enough for the pilot; finer staff permissions can come later as a `members` subcollection.

### 3.5 `services/{serviceId}` — a service offered

| Field | Type | Notes |
|---|---|---|
| `ownerUid` | string | creator |
| `ownerType` | `provider` \| `business` | |
| `businessId` | string \| null | set when `ownerType == 'business'` |
| `title`, `description` | string | |
| `categoryId` | string | |
| `priceFrom` | number \| null, `currency` (e.g. `KES`), `priceNote` | **Guess:** "from" pricing, since repair quotes vary |
| `turnaround` | string | e.g. "Same day" |
| `status` | `draft` \| `active` \| `paused` | owner-controlled |
| `moderation` | map | *admin* |
| `searchTokens`, timestamps | | |

### 3.6 `listings/{listingId}` — marketplace product

| Field | Type | Notes |
|---|---|---|
| `ownerUid`, `ownerType` (`seller` \| `business`), `businessId` | | as services |
| `title` ≤140, `description` ≤8000 | string | |
| `categoryId`, `brand`, `model` | string | |
| `condition` | `new` \| `refurbished` \| `used` | |
| `price` | map | `amount` (number), `currency`; or `priceOnRequest: true` |
| `specs` | map | free-form key/value, e.g. `{ ram: "8 GB" }` |
| `imagePaths` | array ≤10 | Storage paths under `public/` (for when Cloud Storage is on) |
| `imageUrls` | array ≤10 | Public photo URLs in Vercel Blob, written only by the server (`/api/listing-images`, admins). The first is the cover. Used while Cloud Storage needs the paid plan |
| `stockImageUrl` | string \| null | Sample data only: an illustrative Unsplash photo (free licence, no attribution needed) shown while `imageUrls` is empty, labelled "Sample photo". Removed with the rest of the seed data |
| `availability` | `in_stock` \| `limited` \| `out_of_stock` \| `on_order` | |
| `location` | map | optional, for "near me" product search |
| `status`, `moderation`, `searchTokens`, timestamps | | as services |
| `stats` | map | *server*. `views`, `enquiries` |

No cart, order or payment fields. The brief defers transactions; enquiries are the conversion event for now.

### 3.7 `diagnosticSessions/{sessionId}` — Smart Diagnostics

One document per problem a person brings to TechMtaani.

| Field | Type | Writer | Notes |
|---|---|---|---|
| `uid` | string | client | owner |
| `device` | map | client | `categoryId`, `brand`, `model`, `description` |
| `intent` | string, optional | client | `problem` \| `health` \| `meaning` \| `buying`: the kind of question the person picked. Missing means they did not pick one |
| `gadgetId` | string, optional | client | the saved gadget this is about (3.20). The server ignores one that is not the person's own |
| `battery` | int 1-100, optional | client | battery health the person typed in the health questions |
| `problem` | string ≤4000 | client | what the person typed or tapped |
| `attachmentPaths` | array ≤5 (app sends ≤3) | client | Vercel Blob paths under `diagnostics/{uid}/{sessionId}/`, returned by `/api/diagnosis-photos` |
| `locale` | string | client | e.g. `en-KE`, `sw-KE` |
| `status` | `submitted` → `analysing` → `completed` \| `failed` | client sets `submitted` only, then *server* | |
| `result` | map | *server* | see below |
| `feedback` | map | owner | `helpful` (bool), `rating` 1–5, `comment`, `submittedAt` |
| `outcome` | map | owner | SAO, see section 5 |
| `followUpAt` | ts | *server* | when to ask "did this solve it?"; set for problems only |
| `review` | map | *admin* | `flagged`, `note`, `reviewedBy`, `reviewedAt` for AI quality review |
| `createdAt`, `updatedAt` | ts | | |

`result` shape (written by the server after calling Claude):

```js
{
  model: "claude-…",              // exact model id used
  summary: "…",
  possibleCauses: [
    { title: "Loose display connector", likelihood: "medium", kind: "hardware", explanation: "…" }
  ],
  steps: [ { order: 1, text: "…", risk: "safe" | "caution" } ],
  recommendProfessional: true,
  suggestedServiceCategoryIds: ["phone-screen-repair"],
  confidence: "low" | "medium" | "high",
  disclaimer: "This is guidance, not a definitive technical assessment.",
  intent: "problem",              // the kind of question the AI answered; missing on old answers
  verdict: "good" | "watch" | "act" | "unknown" | null, // null for problems
  findings: [ { title: "Battery", status: "watch", detail: "…" } ], // empty for problems
  considerReplacing: false,       // repair probably not worth it
  inScope: true,                  // false when the request is not a gadget problem
  safetyWarning: "…" | null,      // swollen battery, burning smell, liquid + power
  followUpQuestions: ["…"],       // up to 3, asked when the model is unsure
  analysedAt: ts
}
```

`inScope`, `safetyWarning` and `followUpQuestions` were added with the first Smart Diagnostics build. They are server-written like the rest of `result`, so no rules change.

The brief requires the product to "communicate uncertainty appropriately". The model enforces that structurally: causes carry a `likelihood` rather than a single verdict, there is an explicit `confidence`, and the disclaimer is stored with the result so the UI always shows the wording the server used. Because `result` is server-only, a client cannot fabricate or edit a diagnosis.

`suggestedServiceCategoryIds` is the bridge from Diagnostics to Nearby Services: the "find a professional" button queries providers in those categories near the user.

Owners can delete their own sessions (privacy). The server keeps only aggregated counts in `metrics`, so deletion does not break reporting.

**Server must check:** rules cannot loop over a list, so before sending attachments to Claude the server must confirm every `attachmentPaths` entry starts with `diagnostics/{uid}/{sessionId}/`. `/api/diagnosis-photos` builds every path from the verified uid, so nobody can write into another person's folder.

### 3.8 `enquiries/{enquiryId}` and `messages` — enquiries and contact

One enquiry covers every "contact this provider / seller / business" action across the three pillars.

| Field | Type | Notes |
|---|---|---|
| `fromUid`, `fromName` | string | sender |
| `recipientUid` | string | owner of the target |
| `businessId` | string \| null | set when the target belongs to a business, so all members see it |
| `target` | map | `type`: `provider` \| `seller` \| `business` \| `service` \| `listing`; `id` |
| `subject` ≤140, `message` ≤4000 | string | |
| `contactPreference` | `in_app` \| `phone` \| `whatsapp` \| `email` | |
| `contactValue` | string | the sender's number/email, shared only with the recipient |
| `diagnosticSessionId` | string \| null | links the enquiry to the problem that led to it |
| `status` | `open` \| `responded` \| `closed` | |
| `outcome` | map | sender only. `connected`, `resolved`, `rating` 1–5, `reportedAt` |
| `createdAt`, `updatedAt`, `lastMessageAt` | ts | |
| `shopRepliedAt` | ts | set (to `request.time`) only by the shop's side when it replies in the app; reviews through the enquiry need it. Older replies were backfilled by `scripts/backfill-shop-replies.mjs` |

`messages/{messageId}`: `senderUid`, `body` ≤4000, `createdAt`. Participants only. Messages cannot be edited or deleted, which keeps the thread trustworthy for disputes.

On create, the rules load the target document and check that `recipientUid` and `businessId` match its real owner. Nobody can drop an enquiry into an inbox it was not meant for. A sender can only attach a diagnostic session they own.

**Replies:** each reply is a `messages` doc written in the same batch as an update of `lastMessageAt` on the enquiry. Either side may bump `lastMessageAt` (always to `request.time`); a shop's reply also sets `status: 'responded'`. Lists query by `recipientUid` or `fromUid` and sort on the device, so they need no composite index.

**TechMtaani's own products:** listings with `ownerUid: 'techmall'` (sold by TechMtaani itself) take enquiries with `recipientUid: 'techmall'`. No person signs in as that uid, so the rules treat any active admin as a participant of those enquiries only: admins reply, mark done and reopen them from the "TechMtaani store" tab under Enquiries, and alerts for them go to every admin's devices. Admins still cannot write into a shop's own conversations. Replies are ordinary conversation, not a sensitive admin action, so they need no audit log.

**Guess:** contact preference defaults to in-app messages, with phone and WhatsApp as options, since WhatsApp is the usual way to reach a technician in the target market. Admins can read all enquiries (the brief's "monitor enquiries").

#### 3.8.1 Instant replies

Within seconds of a customer's **first** message, the server (`/api/push` notify → `server/enquiries/autoReply.ts`) writes one message for the business, `{ senderUid: recipientUid, body, auto: true, createdAt }`. Clients cannot write `auto`. It does not change `status`, `lastMessageAt` or `shopRepliedAt`, so the enquiry still counts as waiting for the business (alerts, the 2-hour email, reviews unchanged). `autoReplies/{enquiryId}` (server-only) allows one per enquiry and records `kind` (`note`, `ai`, `off`), `model` and times, for usage counts and a paid plan later.

- **Note** (rules): thanks, open now / next opening from `hours` (Nairobi time), the listed price and availability of the product asked about, and that the business will reply personally.
- **AI** (Gemini, 15 s budget): answers the question from the business's published facts only (profile, hours, active listings and services, its FAQ). The reply is dropped for the note if it mentions an amount not among published prices, a phone number or a link. A follow-up line is always added.
- **Settings** at `providers/{uid}/private/autoReply`: `enabled`, `ai`, `prices` (bools, default true) and `faq` (≤1500). For TechMtaani's own store the doc is `providers/techmall/private/autoReply`, managed by admins from the store tab.
- Skipped for sample (`seed-*`) shops and enquiries older than 10 minutes. `AUTO_REPLY=off` in Vercel switches it off.

### 3.9 `articles/{articleId}` — Technology Intelligence

`title`, `slug`, `summary`, `body` (Markdown, ≤200 KB), `coverImagePath`, `categoryIds`, `deviceTags` (e.g. `["android", "samsung"]`), `kind` (`article` \| `guide` \| `tutorial` \| `update`), `relatedArticleIds`, `searchTokens`, `authorUid`, `status` (`draft` \| `review` \| `published` \| `archived`), `publishedAt`, timestamps.

Public sees `published` only. **Guess:** only admins write articles for now. If outside contributors are wanted later, add an `editor` role rather than widening `admin`.

`deviceTags` and categories let a diagnostic result link to related troubleshooting guides.

### 3.10 `categories/{categoryId}` — platform taxonomy

`kind` (`device` \| `service` \| `product` \| `article`), `name`, `slug`, `parentId`, `icon`, `order`, `active`. Public read, admin write. One collection keeps the "manage platform categories" screen simple.

### 3.11 `reports/{reportId}` — moderation reports

`reporterUid`, `target { type, id }`, `reason` (`spam` \| `fraud` \| `inappropriate` \| `inaccurate` \| `other`), `details`, `status` (`open` \| `actioned` \| `dismissed`), `resolution`, `resolvedBy`, timestamps. Anyone signed in files a report; the reporter and admins can read it; admins resolve it. The admin's actual action on the target (suspending a listing, say) is audited separately.

### 3.12 `users/{uid}/notifications/{id}`

`type`, `title`, `body`, `link`, `createdAt`, `readAt`. Written by the server (new enquiry, verification decision, follow-up reminder). The owner can only set `readAt`.

### 3.13 `config/{configId}`

`config/public` (readable by everyone: feature flags, maintenance banner, supported cities) and private config documents (admins only). Every write is audited.

### 3.14 `metrics/...`

Server-written aggregates, admin-read only. **Guess:** `metrics/daily/days/{yyyy-mm-dd}` with the counts in section 5, plus `metrics/totals`. Computed by a scheduled job so the admin dashboard never scans raw collections.

### 3.15 `rateLimits/{id}`

Server only; clients can neither read nor write. Daily counters for Smart Diagnostics: `diagnose_{uid}_{yyyy-mm-dd}` per person and `diagnose_all_{yyyy-mm-dd}` for everyone, each with `count`, `day` and `expiresAt`. **Guess:** limits of 3 per guest, 10 per account and 1000 in total per day, overridable with env vars. Turn on a Firestore TTL policy on `expiresAt` so old counters clean themselves up.

### 3.16 `shopLinks/{name}` — readable shop links

`techmtaani.online/<name>` opens a business's page: its repair page when it repairs (which links to its products), otherwise its Marketplace page. The document id is the name; it holds `ownerUid` and `createdAt`. Names are 3 to 40 lower-case letters, digits and single inner dashes, and a list of reserved words (the site's own routes and brand names, kept the same in `shared/shopLinks.ts` and `firestore.rules`) is refused.

Anyone can read. A signed-in, non-guest, active account with a provider or seller profile creates a name for itself; nobody can overwrite, move or delete one from the app, so links that were shared or printed keep working. The Business Hub makes the first name from the business name (`iconictechstore`, then `iconictechstore-ruiru`, `iconictechstore2`…) and the owner can pick a new one; the newest is the one shown. Admins remove an abusive name in the Firebase console. The old `/nearby/shop/{uid}` and `/marketplace/seller/{uid}` links keep working.

### 3.17 Repeat customers: `customers`, `jobs`, `reviews`, `savedShops`

The loop that brings customers back to the same shop: the shop records a job or sale, TechMtaani reminds it when to follow up, the customer reviews and saves the shop.

| Collection | Who reads | Who writes | Notes |
|---|---|---|---|
| `customers/{shopUid}_{u_uid \| p_phone \| w_random}` | the shop, admins | the shop | `name`, `phone` (only with `consent: true`), `customerUid` + `enquiryId` (only when that person sent this shop that enquiry), `source` (`enquiry` \| `walk_in`), `optedOut`, `visits`, `lastVisitAt`, `lastDevice` |
| `jobs/{id}` | the shop, the named customer, admins | the shop; the customer only toggles `remindersOff` | `kind` (`repair` \| `sale`), `device`, `work`, `price`, `warrantyDays`, `warrantyEndsAt`, `checkAt`, `checkNote`, `followedUp` (`thanks`, `warranty`, `check`), `reviewKey` (random, for the walk-in review link), `reminded.<kind>` (*server*) |
| `reviews/{shopUid}_{uid}` | public while `hidden == false` | the reviewer; admins set `hidden` (audited) | `rating` 1-5, `text` ≤500, `reviewerName`, `via` = an enquiry the reviewer sent this shop that the shop answered (`shopRepliedAt` set), a job naming them, or a job plus its `reviewKey` |
| `savedShops/{uid}_{shopUid}` | the customer and the shop | the customer | `shopName`, `shopPath` |

Follow-ups are due (shared/followUps.ts): thank-you and review request from 20 hours to 7 days after the job, warranty in its last 7 days, check from `checkAt` for 30 days. The shop's **My customers** tab lists them with a ready-written WhatsApp message sent from the shop's own phone. `GET /api/reminders` runs daily at 05:00 UTC (08:00 Nairobi) by Vercel Cron: it sends customers with an account a free phone alert and each shop one summary alert, and records `reminded.<kind>` so nothing is sent twice. Set `CRON_SECRET` in Vercel to restrict who can trigger it; without it, running it again sends nothing new. All queries use one field, so no composite index is needed.

---

### 3.18 `shopViews/{shopUid}_{day}` and automatic shop emails

Daily counters per shop, `day` = days since 1970 (UTC): `views` (shop page or product page opened), `calls` and `whatsapp` (taps on those buttons). The app (`src/lib/shopViews.ts`) adds 1 per visitor, shop, kind and day (remembered on the device), never for the shop's own visits or sample shops. Rules: anyone may create today's document with exactly one counter at 1, or add exactly 1 to one counter; only the shop and admins read. The Business Hub shows "Your shop in the last 7 days" from the last 14 documents, read by id (no index).

`emailPrefs/{uid}` (server only): what the automatic shop emails sent (`lastSentDay`, `weeklyDay`, `nudgeAt`, `nudgeStreak`, `enquiriesEmailed`, `sent.<kind>`), the "Stop these emails" switch `off`, and the random `key` in that link.

`GET /api/reminders` (Vercel Cron at 05:00, 10:00 and 15:00 UTC = 08:00, 13:00, 18:00 Nairobi) also runs `server/email/shopEmails.ts`: at most one email per shop per day and 8 per run (the info@ mailbox takes about 15-20 an hour), in this order: an enquiry with no reply for 2+ hours (each enquiry once); the Monday weekly report (views, taps, enquiries, up to 3 tips from what the profile is missing); "here is what you missed" after 3 days without opening the app (Firebase Auth `lastRefreshTime`), at most weekly and 3 times in a row until the owner comes back. Only live, real shops whose owner account has an email; new shops get 3 days' grace except for enquiries. Every email has `List-Unsubscribe` (one-click) and a "Stop these emails" link to `/email/unsubscribe?u=&k=` (served by `/api/welcome-email`). `EMAIL_NUDGES=off` in Vercel switches the emails off.

### 3.19 `refStats/{ref}_{day}` (customer group links)

Daily counters per `?ref=` link (`ref` as `cleanRef` in `shared/invites.ts`; `day` = days since 1970, UTC): `visits` (opened the site through the link), `checks` (finished an AI diagnosis) and `enquiries` (sent an enquiry) by people whose last link, remembered on the device for 60 days, was this one. The app (`src/lib/refStats.ts`) adds 1 per device, link, kind and day. Rules: anyone may create today's document with exactly one counter at 1, or add exactly 1 to one counter; only admins read. Admin > Group links shows the last 30 days (one range query on `day`) and makes the links (`groupRef`, `groupLink`). Sign-ups through a link are in `signupSources/{uid}`.

**Ask usage:** Admin > Ask usage counts AI questions from `diagnosticSessions` directly (`shared/askStats.ts`; one range query on `createdAt`, at most 1,000 documents), so nothing extra is stored. It leaves out admins' own questions unless asked, uses Kenyan days, and misses questions people deleted.

### 3.20 `gadgets/{id}` (My Gadgets)

A gadget someone saved, with its check-ups. Only the owner reads it; admins cannot.

| Field | Type | Writer | Notes |
|---|---|---|---|
| `uid` | string | owner | never changes, except when a guest signs in (`/api/merge-guest`) |
| `categoryId`, `brand`, `model`, `name` | string | owner | `name` is an optional nickname |
| `checks` | array ≤24 | owner, *server* | `{ at (ms), battery (1-100 or null), verdict, sessionId (null for a quick check-up) }`, oldest first. The server adds the result of a health question that carries `gadgetId` |
| `nextCheckAt` | ts | owner, *server* | 30 days after the last check |
| `remindersOff` | bool | owner | |
| `locale` | string | owner | language of the alert |
| `remindedFor` | ts | *server* | the `nextCheckAt` already announced by `/api/reminders` |

### 3.21 `sharedAnswers/{shareId}` (answers people shared)

A copy of one answer, made when the person who asked turns on "Share this answer" (off by default). `techmtaani.online/a/{shareId}` opens it (`SharedAnswerPage`) and invites the visitor to ask their own. The server writes it (`PUT /api/diagnose`) and removes it (`DELETE /api/diagnose`, also when the question is deleted), and keeps the id on the session as `shareId`.

It holds `device` (kind, brand, model), `locale`, `createdAt` and `result` without `model` and `followUpQuestions`, copied field by field by `publicCopy`. It never holds the uid, the session id, the question or the photos. Rules: anyone may `get` one by its random 7-character id; nobody may list them; clients never write. Pages carry `X-Robots-Tag: noindex`, so search engines leave them out.

Visits, and the questions those visitors ask, are counted in `refStats` under `answer`.

## 4. Cloud Storage layout

| Path | Read | Write | Limits |
|---|---|---|---|
| `diagnostics/{uid}/{sessionId}/{file}` | owner, admins, server | owner (create only) | images, 10 MB |
| `public/users/{uid}/...` | anyone | owner | images, 5 MB |
| `public/businesses/{businessId}/...` | anyone | business members | images, 5 MB |
| `public/content/...` | anyone | admins | images, 10 MB |
| `verification/{uid}/{file}` | owner, admins | owner (create only) | images or PDF, 10 MB |
| anything else | nobody | nobody | |

Storage rules read the same `users/{uid}` document from Firestore for roles and suspension, so both databases agree. Diagnostic photos may show personal information on the screen, so they are never public, and the brief's "protect user information and uploaded files" applies here first.

**Guess:** files are not editable once uploaded (create, not update), so a verification document an admin reviewed cannot be silently swapped.

---

## 5. Successful Assistance Outcomes (SAO)

The brief makes SAO the primary metric: *did the person get the help they came for?* TechMtaani has two places where help happens, so outcomes are captured in both, always reported by the person who needed help.

**Diagnostic outcome** (`diagnosticSessions.outcome`):

| `status` | Meaning | Counts as SAO |
|---|---|---|
| `pending` | not reported yet | – |
| `resolved_self` | fixed it by following the guidance | yes |
| `resolved_with_provider` | fixed by a professional found here (`providerId`, `enquiryId` set) | yes |
| `unresolved` | still broken | no |
| `abandoned` | gave up / no longer relevant | no |

**Enquiry outcome** (`enquiries.outcome`): `connected` (did the provider or seller actually respond and engage), `resolved` (did it solve the need), `rating`.

**Definition. Guess:** one *assistance case* is a diagnostic session, or an enquiry that was not started from a diagnostic session (so a diagnosis that leads to an enquiry counts once). A case is successful when its diagnostic outcome is `resolved_self` or `resolved_with_provider`, or its enquiry outcome has `resolved == true`.

```
SAO rate = successful cases / cases with a reported outcome
```

Report coverage alongside it (cases with a reported outcome / all cases), since a high SAO rate on 5% coverage means little.

**Collecting outcomes:** the server sets `followUpAt` (**Guess:** 24 hours after a diagnosis, 72 hours after an enquiry) and sends an in-app notification asking "Did this solve your problem?". Answering writes `outcome`.

**Supporting metrics** from the brief, all derivable from these fields:

| Metric | Source |
|---|---|
| Diagnostic submissions, completion rate | `diagnosticSessions` by `status` |
| Satisfaction with recommendations | `feedback.helpful`, `feedback.rating` |
| Provider discovery interactions | client analytics events (not Firestore) |
| Enquiries initiated | `enquiries` count |
| Successful service connections | `enquiries.outcome.connected == true` |
| Repeat usage | distinct `uid` with more than one session or enquiry in 30 days |
| Marketplace engagement | `listings.stats`, listing enquiries |

---

## 6. Audit trail

The brief asks for "audit trails for sensitive administrative actions". These are:

- changing a user's roles or status,
- verifying or rejecting a provider, seller or business,
- suspending or removing a profile, service or listing,
- changing configuration.

`auditLogs/{logId}`: `actorUid`, `action` (e.g. `provider.verify`), `targetPath` (e.g. `providers/abc`), `changes` (before/after of the fields that changed), `reason`, `createdAt`. Admin-read, append-only: nobody can update or delete an entry, admins included.

**How it is enforced, not just encouraged.** An admin's write to any of the fields above must set `lastAuditLogId` to the id of a new audit log written **in the same batch**. The rules use `getAfter()` to check that the log exists after the batch, did not exist before, was written by the same admin, names this exact document, and has the same timestamp. If the app forgets the log, the write is refused. In the app this looks like:

```js
const logRef = doc(collection(db, 'auditLogs'));
const batch = writeBatch(db);
batch.set(logRef, { actorUid: me.uid, action: 'provider.verify', targetPath: `providers/${id}`,
                    changes: { 'verification.status': ['pending', 'verified'] }, reason, createdAt: serverTimestamp() });
batch.update(doc(db, 'providers', id), { verification: { status: 'verified', reviewedBy: me.uid, reviewedAt: serverTimestamp() },
                                         lastAuditLogId: logRef.id, updatedAt: serverTimestamp() });
await batch.commit();
```

Writes made by the server with the Admin SDK bypass rules, so server code must write its own audit entries for any sensitive change it makes.

Content operations (articles, categories, resolving reports) are not audited. **Guess:** they are routine editorial work rather than sensitive actions. They can be added to the audited set the same way.

---

## 7. Queries, search and scale

### 7.1 Nearby Services

Providers store `location.geo` and a `location.geohash` (from `geofire-common`). "Providers near me" is:

1. compute the geohash ranges covering the search radius (`geohashQueryBounds`),
2. query `providers` where `published == true`, `moderation.status == 'ok'`, optionally `serviceCategoryIds array-contains <category>`, ordered by `location.geohash` within each range,
3. drop false positives and sort by true distance on the client with the Haversine formula (the brief's choice),
4. show the distance on each card.

The composite indexes for this are in `firestore.indexes.json`.

### 7.2 Search

Firestore has no full-text search. **Guess:** for the pilot, each searchable document carries `searchTokens`: lowercase words from the title, brand, model and category, plus 3+ letter prefixes, capped at 60. A search box query is `searchTokens array-contains <word>`. This is enough for a few thousand listings in one city. When it stops being enough, sync the same collections to Typesense or Algolia with a server function; the data model does not change.

### 7.3 Aggregation

Counts on the admin dashboard and the `stats` maps on profiles are maintained by the server (scheduled job or document triggers), never computed by scanning collections in the browser.

### 7.4 Limits to know about

- Rules allow 10 document reads per request (20 for batches). The heaviest rule, creating an enquiry for a business listing, uses at most 4.
- `memberUids` is capped at 20 so membership checks stay a single read. Larger businesses would move to a `members` subcollection.
- Public list queries must repeat the visibility filters (`published`/`status` and `moderation.status`), because Firestore checks that a query can only return documents the rules allow.

---

## 8. Permission matrix

R = read, C = create, U = update, D = delete. "Own" means the person's own document, or one owned by a business they belong to.

| Collection | Public | General user | Provider | Seller | Business member | Admin |
|---|---|---|---|---|---|---|
| users | – | R/U own (no admin, no status) | same | same | same | R all; U roles/status (audited) |
| providers | R published | R published | C/U/D own; request verification | R published | R published | R all; verify/moderate (audited) |
| sellers | R published | R published | R published | C/U/D own; request verification | R published | R all; verify/moderate (audited) |
| businesses | R published | R published | R published | R published | C (business role); U content; owner manages members | R all; verify/moderate (audited) |
| services | R active | R active | C/U/D own | R active | C/U/D business-owned | R all; moderate (audited) |
| listings | R active | R active | R active | C/U/D own | C/U/D business-owned | R all; moderate (audited) |
| diagnosticSessions | – | C own; R/D own; U outcome + feedback | same | same | same | R all; flag for review |
| gadgets | – | C/R/U/D own | same | same | same | – |
| enquiries | – | C; R/U as sender or recipient | + recipient | + recipient | + business inbox | R all |
| enquiry messages | – | participants C/R | | | | R all |
| articles | R published | R published | R published | R published | R published | C/R/U/D |
| categories | R | R | R | R | R | C/U/D |
| reports | – | C; R own | same | same | same | R all; resolve |
| shopLinks | R | R | C own (never U/D) | C own (never U/D) | R | R |
| auditLogs | – | – | – | – | – | C (with action), R; never U/D |
| config | R `public` | R `public` | | | | R/W (audited) |
| metrics | – | – | – | – | – | R |
| notifications | – | R own; mark read | same | same | same | – |

---

## 9. Testing the rules

```bash
cd tests/rules
npm install
npm test          # starts the Firestore and Storage emulators and runs every test
```

Requires Node 20+ and Java 11+ (for the emulators). The suite has 44 tests covering each row of the matrix above, including the attacks that matter most: self-granting admin, self-verifying, un-removing a moderated listing, injecting a fake AI result, routing an enquiry to the wrong inbox, reading someone else's diagnostic photos, and admin changes without an audit log.

The tests live in their own folder with their own `package.json`, so they do not depend on the app's toolchain. When the app's `firebase.json` exists it should point at the three rules and index files at the repository root:

```json
{
  "firestore": { "rules": "firestore.rules", "indexes": "firestore.indexes.json" },
  "storage": { "rules": "storage.rules" }
}
```

---

## 10. Open questions

1. Should providers appear publicly before verification? (Section 3.2. Currently yes, with a badge.)
2. Should participant roles need admin approval? (Section 2. Currently self-service.)
3. Server platform: Vercel functions or Firebase Cloud Functions? (Section 1.)
4. Exact SAO definition and follow-up timing. (Section 5.)
5. Launch city or cities, which drives currency (`KES` assumed), locale (`en-KE`, `sw-KE` assumed) and geohash precision.

## 11. Sample data (pilot only)

`POST /api/seed` (api/seed.ts, admins only: send an active admin's Firebase ID token as `Authorization: Bearer`) writes the sample catalog in `server/seed/data.ts`: TechMtaani's own products (`sellers/techmall`, `listings/seed-*`), made-up repair shops (`providers/seed-*`, `services/seed-*`) and the product and service `categories`. Every sample document has `seed: true`, and the app labels sample providers "Sample listing". `config/seed.version` records what was written, so repeat calls write nothing; bump `SEED_VERSION` to rewrite. The 12 sample repair shops (`providers/seed-*`, their services and anything pointing at them) were removed on 2026-12-02 by `scripts/remove-sample-data.mjs`, which runs once on the production build, keeps a full copy in `backups/{runId}` and writes an auditLogs entry; they are no longer seeded. To remove the sample products later, add `'sampleProducts'` to its `STEPS`. **Before production:** delete every remaining document where `seed == true` (keep `categories` if they are still wanted), and remove api/seed.ts.
