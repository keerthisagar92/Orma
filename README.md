# Orma

Small business owners lose work when details, promises and follow-ups slip from memory. Orma finds who promised what in a message or voice note, reminds the owner when it is due, and drafts the follow-up. The owner checks everything before it is saved, and sends every message themselves.

This is a student project in testing. Please use made-up messages only.

## What it does

- Reads pasted, typed or spoken updates in English, Hindi, Kannada, Malayalam, Tamil and Telugu.
- Saves each promise with who will do it, the date, time and amount.
- Plans the next step when a promise is due, and drafts a follow-up.
- Answers questions about the owner's saved promises, typed or spoken.

## Folders

- `src/` – the server: `server.js` (pages, routes and AI reading), `planner.js` (database, reminders and next steps), `auth.js` (Google sign-in).
- `public/` – the page people see. `mask.js` hides phone numbers and emails, and the server uses it too.
- `test/` – automatic tests.

## Run it

You need Node.js 22.22 or later and a Postgres database. Orma creates its own tables.

1. `npm install`
2. Set the settings below as environment variables.
3. `npm start`, then open `ORMA_URL`.

`npm test` runs the tests and needs no settings.

## Settings

Never put real values in this repository.

| Name | Needed | What it is |
|---|---|---|
| `DATABASE_URL` | Yes | Postgres connection address |
| `OPEN_APIKEY` | Yes | OpenAI key |
| `ORMA_URL` | Yes | The app's own address, such as `http://localhost:3000` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Yes | Google sign-in key. Its redirect address is `ORMA_URL` + `/auth/callback` |
| `ORMA_CONTACT_EMAIL` | Yes | Shown in the privacy notice |
| `ORMA_INVITE_CODE` | Yes | New people join through `ORMA_URL/?invite=<code>` |
| `SARVAM_API_KEY` | No | Turns on voice |
| `POSTHOG_KEY`, `POSTHOG_HOST` | No | Turns on usage counts |
| `ORMA_AI_PER_PERSON` | No | AI requests per person per day. Usually 20 |
| `ORMA_AI_PER_DAY` | No | AI requests per day for everyone. Usually 500 |
| `ORMA_MAX_PEOPLE` | No | How many people can join. Usually 100 |
