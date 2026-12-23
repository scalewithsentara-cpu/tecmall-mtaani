# Ask anything about your gadget: design

**Why.** A gadget breaks once in a while, but people have questions about it all the time ("what
does 76% battery health mean?"). TechMtaani should be the place you ask, with fundis and shops as
what you do next. The AI already answers such questions; the pages around it assume a fault.

**Goals.** Four ways in: *Something's wrong*, *Check its health*, *What does this mean?*, *Before I
buy*. An answer page that fits each. A front page that leads with "Ask anything about your gadget".

**Not now.** My Gadgets (saved health record, monthly check-up) comes next. Public answer pages for
Google overlap with the articles pillar, which is parked. No prices in answers, as before.

## Approaches

1. **One flow with an `intent` (chosen).** Same session, limits, photos and AI call. The door is a
   hint; the AI returns the kind of question it actually answered, and the page follows that.
2. Four separate features. Clearer code per page, but four copies of upload, limits and history.
3. Only new wording. Quick, but a healthy phone would still get "possible causes".

## Behaviour

- `/diagnostics?ask=problem|health|meaning|buying` opens a door, so posters can link to one. With no
  `ask`, it is a plain question box and the AI works out the kind.
- Health and Before I buy ask short tap-to-answer questions; the answers are written into `problem`
  as plain lines, so shops and history keep working unchanged.
- What does this mean? works with a photo alone.
- `intent` on the session is optional and client-written. `result.intent`, `result.verdict`
  (`good|watch|act|unknown`) and `result.findings` are server-written. Old sessions have none of
  them and show as problems.
- "Did this solve your problem?" and the 24-hour follow-up are only for problems, so successful
  assistance numbers stay honest.
- Next step after the answer: a fundi when one is useful, the marketplace when buying or when the
  gadget is not worth repairing, and "sell it" when it is healthy.
- Buying advice must not overclaim: the 1555 IMEI check shows a phone is genuine, not that it is
  not stolen.

## Order of work

Shared types and rules, then prompt and normalizer (tests first), form, answer page, front page,
then screenshots against the emulators.
