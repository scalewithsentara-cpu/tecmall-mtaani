# My Gadgets: design

**Why.** One good answer brings a person once. A saved gadget with a health history gives them a
reason to come back every month, and shows when it is time for a new battery, a fundi or a sale.

**Goals.** Save a gadget (from an answer, or directly). See its battery over time. A monthly check-up
that takes ten seconds. A reminder when it is due. Ask about a saved gadget without typing it again.

**Not now.** Emails about check-ups, reading battery health automatically (a website cannot), sharing
a health record with a buyer, warranties and receipts.

## Approaches

1. **One `gadgets` document with its checks inside (chosen).** One read shows everything; a year or two
   of monthly checks fits easily. Rules only cap the list, which is fine for a private document.
2. Checks as a subcollection. Stricter rules per check, but more reads and a harder delete.
3. Work it out from past questions. Nothing to save, but quick check-ups would have nowhere to go.

## Behaviour

- **Quick check-up**: battery % if the gadget shows it, and "working fine" or "something changed". No
  AI call, so it is instant and free to run. "Something changed" leads to the question page.
- **Full check**: the existing health question, started from the gadget. The session carries
  `gadgetId` and `battery`; the server adds the result to the gadget.
- Battery words: 90 and above strong, 80 to 89 normal wear, below 80 worn (Apple's own line is 80%).
  Worn links to battery replacement nearby. No predictions of when it will wear out.
- Next check-up is 30 days after the last one. `/api/reminders` sends one phone alert per person per
  round, only to people who turned alerts on. The page shows "Check-up due" either way.
- Guests can save gadgets; they move with them when they sign in (`/api/merge-guest`).
- Only the owner reads a gadget. Admins cannot.
