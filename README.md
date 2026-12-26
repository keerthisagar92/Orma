# Orma

Small business owners lose work when details, promises and follow-ups slip from memory. Orma finds who promised what in a message or voice note, keeps each customer and deal up to date, reminds the owner when it is due, and drafts the follow-up. The owner checks everything before it is saved, and sends every message themselves.

This is a student project in testing. You can use your real work, but change customer names and leave out private details. Use made-up details in voice notes.

## What it does

- Reads pasted, typed or spoken updates in English, Hindi, Kannada, Malayalam, Tamil and Telugu.
- Saves each promise with who will do it, the date, time and amount.
- Keeps a page for each customer: person, company, deals, history, and details such as preferences, who decides, open questions, important dates and how to reach them. The owner confirms each one.
- Works out each deal's status (talking, waiting for customer, needs you, in progress, closed) with fixed rules, and shows why. Silence never closes a deal.
- Plans the next step when a promise is due, and drafts a follow-up.
- Emails the owner each morning when something is due or a deal has gone quiet, with a link to stop.
- Remembers which promises each customer kept, moved or cancelled, and sets the tone of the follow-up to match.
- Learns from the owner's corrections: the same change made twice, in any of the six languages, is used next time.
- Suggests names in English letters, and keeps promises and details in the language they were said in.
- Answers questions, typed or spoken, using only what the owner saved. It replies to greetings, but not to general questions.
- Tracks what is part of the work. “Hold off on the wardrobes” puts that part on hold, and “include them too” brings it back. Each change keeps the customer's words, and the customer's page shows what changed.
- Reads its answers aloud, if the owner wants: never, only after a spoken question, or always.
- Links promises. When a message says “after that” or “before that”, Orma suggests the order and a date that fits. The owner confirms it, and Orma shows what is on hold and why.
- Keeps requests apart from promises. “Can you send the revised quote?” becomes “Will you do this?”, and only the owner's yes makes it a promise.
- Lets the owner pause drafts for one customer. Reminders still appear.
- Drafts replies to customers' questions from the owner's earlier replies, saved answers and business profile. If a fee, price, date or place is not clearly covered, it asks the owner instead of guessing. The owner checks every reply before sending.
- Shares a page with a customer, if the owner turns it on. The customer sees only the promises marked as shared, and can say yes or no, ask for more time, report something done, or write back. Nothing changes until the owner confirms it.

## How it works

1. **Tell.** The owner pastes a message, types what was agreed, or records a voice note. Phone numbers and emails in the text are hidden first.
2. **Read.** The Reader (an AI model) returns names, promises, dates, amounts, details and deal news in a fixed format. Each item must come with an exact quote. Code then checks that the quote, name, date and amount are really in the message, and drops or blanks what is not.
3. **Check.** The owner sees every item in a form, fixes it or leaves it out, and saves. Only this step writes to the records.
4. **Remember.** Orma updates the customer and deal. Fixed rules in code, not AI, work out each deal's status and what is on hold.
5. **Act at the right time.** A saved date puts a job in a queue. When it is due, the Planner picks one next step from a short allowed list: follow up, suggest a new date, wait one day, or ask the owner. It uses the promise, the customer's saved preferences and how they kept earlier promises, and may draft a message.
6. **Send.** The owner opens the draft in WhatsApp and sends it. Orma checks again after two days, and makes the second message a different, easier question. After two unanswered messages it stops drafting and asks the owner to decide.
7. **Learn.** Orma learns from what the owner does, without extra steps:
   - *Corrections.* Changing a date, time, amount, name, deal, wording or who does it, adding a promise Orma missed, or leaving one out. Two examples make a habit; one does not. Items it expects the owner to leave out are still shown, unticked.
   - *Replies.* Each saved reply can shape the next draft. The owner can switch any reply off.
   - *Style.* Once two drafts have been reworded, new ones follow the owner's greeting, length and tone.
   - *Trust.* Orma counts how many promises needed no change. At 8 in 10 or better, over at least five promises, clear items shrink to one line each, and only doubtful ones open.

   The owner can see and clear all of this on the Memory page.

The AI reads, suggests and drafts. It cannot save, close a deal or send anything.

## Tech stack

| Part | What it uses | Why |
|---|---|---|
| Page | React 19 and Motion, built into plain files with esbuild | One build makes both the live site and the demo |
| Server | Node.js 22, using its built-in web server | Two dependencies: `pg` and `pg-boss` |
| Database | Postgres on Supabase, with row-level security | The database itself limits each owner to their own rows |
| Reminders | `pg-boss`, a job queue inside Postgres | A promise and its reminder are saved together, or not at all |
| Reading, planning and answers | OpenAI `gpt-6-luna` through the Responses API, with a fixed JSON format and `store: false` | Code can check every field |
| Voice | Sarvam AI `saaras:v4` for listening and `bulbul:v4-flash` for speaking | Speech in Indian languages |
| Sign-in | Google sign-in with PKCE | No passwords to keep |
| Usage counts | PostHog | Counts actions, never message text. Each AI call sends `used AI` with its `task` and token counts. Demo visits send `started demo` and `used demo` with an `action` |
| Hosting | Railway | Runs the server and its reminders all the time |

## How it differs from an AI-native or agentic CRM

These names have no fixed meaning. Vendors usually call a CRM *AI-native* when it [fills itself in from connected email, calendars, calls and meetings](https://ahoy.ai/ai-native-crm/), and *agentic* when AI agents also do the next step, such as [drafting follow-ups, booking meetings or moving deals](https://automatenexuscrm.com/blog/best-ai-native-crm), often with approval rules.

| | Usual AI-native or agentic CRM | Orma |
|---|---|---|
| Made for | Sales teams | Owners of small businesses in India who sell through chats and calls |
| Main record | Contacts, companies and pipeline stages | The promise: who owes what to whom, and by when |
| How data gets in | Connects to an inbox, calendar or meeting recorder | The owner pastes, types or speaks. Nothing is connected |
| What it chases | The seller's next step | Both sides' promises, and which one is holding up the other |
| Deal stage | Moved by a person or an AI agent | Worked out from the promises by fixed rules, with the reason shown |
| What AI may do alone | Ranges from suggesting to acting, by product and settings | Read, suggest and draft. The owner confirms every saved item and sends every message |

The cost of this choice is effort: Orma knows only what the owner tells it, so it will miss anything they do not add. A connected CRM catches more by itself.

Several products overlap with parts of Orma. Many CRMs ask for approval before a change, some CRMs in India log WhatsApp chats and calls, and others turn promises from messages or meetings into tasks. Orma's bet is on the mix: small, multilingual and built around promises. This comparison comes from public vendor pages read in December 2026, not from trying each product.

## Folders

- `src/` – the server: `server.js` (pages, routes and AI reading), `planner.js` (database, reminders and next steps), `deals.js` (deal statuses and customer matching), `auth.js` (Google sign-in), `lessons.js` (learning from corrections), `replies.js` (rules for drafting replies), `agreement.js` (parts of the work, links and requests).
- `frontend/` – the source of the page. `site.jsx` is the live site, and `app.jsx` holds the shared parts and the demo. `frontend/index.html` is the demo on its own, with made-up data.
- `public/` – the built page the server sends. Do not edit `app.js`, `style.css` or `index.html` here. `mask.js` hides phone numbers and emails, and the server uses it too.
- `test/` – automatic tests.

## Run it

You need Node.js 22.22 or later and a Postgres database. Orma creates its own tables.

1. `npm install`
2. Set the settings below as environment variables.
3. `npm start`, then open `ORMA_URL`.

`npm test` runs the tests and needs no settings.

After changing anything in `frontend/`, run `npm install` and `npm run build` in that folder. This rebuilds `public/` and the demo.

## Settings

Never put real values in this repository.

| Name | Needed | What it is |
|---|---|---|
| `DATABASE_URL` | Yes | Postgres connection address |
| `OPEN_APIKEY` | Yes | OpenAI key |
| `ORMA_URL` | Yes | The app's own address, such as `http://localhost:3000` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Yes | Google sign-in key. Its redirect address is `ORMA_URL` + `/auth/callback` |
| `ORMA_CONTACT_EMAIL` | Yes | Shown in the privacy notice |
| `SARVAM_API_KEY` | No | Turns on voice |
| `BREVO_API_KEY`, `ORMA_EMAIL_FROM` | No | Turn on the 9:15 am email fallback of what is due. The second is the sender address confirmed in Brevo |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | No | Turn on the 9:15 am Web Push morning briefing. `VAPID_SUBJECT` is a contact address such as `mailto:you@example.com` |
| `WA_ACCESS_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_VERIFY_TOKEN`, `WA_APP_SECRET` | No | Turn on WhatsApp forwarding (Meta Cloud API, webhook `/api/whatsapp/webhook`). All four are needed. Owners connect their number in Settings, and forwarded messages wait on Home for up to 7 days. When a message names nobody, Orma asks who it is from with a list to tap |
| `POSTHOG_KEY`, `POSTHOG_HOST` | No | Turns on usage counts |
| `ORMA_AI_PER_PERSON` | No | AI requests per person per day. Usually 20 |
| `ORMA_AI_PER_DAY` | No | AI requests per day for everyone. Usually 500 |
| `ORMA_MAX_PEOPLE` | No | How many people can join. Usually 100 |
