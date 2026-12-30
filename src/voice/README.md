# Voice assistant

A live AI voice agent on the site. Visitors talk (or type) in Hinglish, Hindi or English, and the
agent answers and takes them to the right page or section while it talks.

The assistant is called **EuroJini** whatever voice speaks it. Every call **starts in English** and
changes language when the visitor speaks another one or asks (the owner, 18 Dec 2026): the openings
in `config/demos.ts` and `config/session.ts`, the rule in `config/speech.ts`.

- **Where it shows:** the live demo stage in the hero of `/services/industry-specific/real-estate`.
  When the stage scrolls out of view, a black pill (the "island") appears at the top of the window:
  before a call it offers to start one, during a call it carries the conversation to every page.
  Tap it and it opens into a panel with the transcript and the controls.
- **Look:** one signature element, the orb (dark glass sphere, light inside that follows the real
  audio). Everything else is near-black with white type. Styles are at the end of `src/index.css`.
- **Voice service:** since 18 Dec 2026 Google's Gemini 4 Live answers every call, on the public
  domain too (see "The Gemini engine" below). The earlier engine, reachable with `?engine=xai`:
  xAI Grok Voice (`grok-voice-3.0`), browser to xAI over a WebSocket, spoken by ElevenLabs.

## Setup

| Setting | Where | What |
| --- | --- | --- |
| `XAI_API_KEY` | server only (`.env.local`, Vercel env) | The xAI key. Never sent to the browser. |
| `ELEVENLABS_API_KEY` | server only (`.env.local`, Vercel env) | Optional. When set, replies are spoken by an Indian ElevenLabs library voice (v4 Turbo) through `/api/voice/speak`; the xAI voice is then only the fallback. Never sent to the browser. |
| `VOICE_AGENT_ENABLED=false` | server, optional | Switches the assistant off. |

The browser asks `POST /api/voice/token` for a token that lasts 2 minutes and can only open one
call. That endpoint accepts same-site requests only, allows 5 starts a minute per visitor and 120
an hour per server instance, and calls end after 5 minutes. Limits are in `config/agent.ts`.

## Files

| File | What it holds |
| --- | --- |
| `config/site-map.ts` | **Edit this when pages change.** Every page and section the agent can open, with the words people use for it in each language. |
| `config/agent.ts` | Voices, the agent's names, company facts, limits, the "Try asking" chips. |
| `config/speech.ts` | **How the agent sounds.** The speech layer: identity, "a conversation, not a script", spelling rule (Hindi in Devanagari, English in Latin), rhythm, feeling, language switching, and one manner sample about a restaurant. Opens the prompt and is repeated in one line at its end. |
| `config/speech-engine.ts` | The ElevenLabs model, limits and the library voice behind each menu voice. Server only. |
| `realtime/cues.ts` | Mood cues: the assistant writes `(sighs)`, ElevenLabs gets `[sighs]`, the captions get neither. |
| `realtime/text-speech.ts` | Cuts a reply's text into pieces (the first from its first few words, so speech starts about 0.3 s after the text; the rest at sentence ends), fetches their speech, plays them in order. If the first piece's speech has not begun within 1.5 s, or fails, the reply is played from the xAI audio kept aside. |
| `config/owner-rules.ts` | The owner's rules of 15 Dec 2026, word for word, as two sections of both sets of instructions: complete, context-aware answers ("Natural conversational intelligence") and navigation as a support to the conversation ("Website navigation"). |
| `realtime/playback.ts` | The queue of sound on its way to the loudspeaker. Knows how much of each reply has been heard, also across a pause between its pieces, and counts such pauses. |
| `realtime/barge.ts` | Lowers the assistant's voice the moment the visitor starts to speak over it (about 0.2 s), until the voice service confirms the interruption (about 1 s) and the voice is cut. `?duck=off` switches it off for a tab. |
| `realtime/hedged-fetch.ts` | Requests to the site's own server that must not hang on a connection that has gone dead. Read its header before changing it: it holds the measurements. |
| `server/speak-pass.ts`, `api/voice/speak.ts` | The signed pass a call gets, and the endpoint that streams ElevenLabs speech for it. |
| `config/session.ts` | What the agent knows and does: Hinglish building blocks, tool rules, conversation flow, rules, tools, the rotating opening lines and the other fixed lines, built on the server from the site map. **Do not add ready-made sentences here: the model recites them** (a unit test checks). |
| `navigation.ts` | What the tools do on the page: open, scroll, highlight, read back what is on screen. |
| `VoiceProvider.tsx` | The call itself. Mounted once in `app/root.tsx`, so it survives page changes. |
| `VoiceHero.tsx`, `hero.css`, `character/` | The live demo on the industry pages since 29 Dec 2026: EuroJini as a 3D character (three.js, loaded after the page) with the conversation beside it. The mouth follows `mouth()` of the speaker, which measures the sound itself (`realtime/audio-out.ts`), not the state of the call. `public/eurojini/eurojini.webp` is a still of the resting character, shown until the 3D is ready and where there is none. Phones have a layout of their own (the `Phones` blocks at the end of `hero.css`): the headline, the character, "Start talking" and "Type instead" are on the first screen, the character grows with the height of the screen (`--figure`), and a call fits on one screen from the character to "End" (`--call`). |
| `VoiceLiveCard.tsx`, `VoiceIsland.tsx` | The earlier card for the same place (not used at the moment, kept in case the character is undone) and the island at the top. While it is small the island shows two lines of what is being said, following the voice, with the last thing done on the page beside the status. |
| `JiniFace.tsx`, `VoiceParts.tsx` | The face in the island, captions, level bars, message box. |
| `realtime/` | Connection, microphone and speaker code. |
| `../../api/voice/token.ts` | The token endpoint. |

## Adding a page or section the agent can open

1. Add it to `config/site-map.ts` (id, path, description, trigger words).
2. Put `data-agent-id="<section id>"` on the section's element. Pages need nothing: the page marker is added automatically.
3. Run `npm run build && npm run test:voice`. It fails if a site-map entry has no element on the built page.

## Tools the agent has

`navigate_to {page, section?, confirmed?}`, `scroll_to_section {section}`,
`highlight_element {element_id}`, `open_booking {}`. Each returns `{ok, now_showing}`, where
`now_showing` is the text on the visitor's screen, so the agent reads prices from the page and does
not make them up. If the visitor has typed into a form, `navigate_to` is refused until the agent
has asked and passes `confirmed: true`.

When the visitor changes page by themselves, the agent gets a silent `[page] …` note.

## Microphone

The widgets say what the microphone is doing: "Allow the microphone in your browser to talk" while
the browser is asking, a moving meter next to Mute while sound arrives, and after 5 seconds of pure
silence "No sound is coming from your microphone (name)", because a working microphone always sends
some sound. If the microphone is blocked or missing, the call carries on by typing.

## Tests

- `npm run test:voice`: site map against the built HTML (needs `npm run build` first).
- `npm run test:voice:e2e`: real conversations in a browser, typed turns in English, Hindi and
  Hinglish, manual navigation, the form guard, and a check that the key never reaches the browser.
  Needs `XAI_API_KEY`. Local: `npm run dev -- --port 5199` first. Live:
  `VOICE_TEST_URL=https://… npm run test:voice:e2e`.
- `npm run test:voice:played`: three calls with real audio (English, Hindi, Hinglish) on the
  healthcare page. A caller's lines are played into the browser as its microphone, one of them
  over the assistant's answer; every piece of sound the assistant plays is recorded with the
  moment it was cut; a speech recogniser writes the recording down and it is compared with the
  caption of the same reply. Prints the timings of the call. About two minutes of live call per
  language, so it runs only when asked (`VOICE_PLAYED=hinglish npm run test:voice:played` for one).
  Recordings and results land in `test-results/played/`.

## The numbers of a call

When a call ends, its timings are kept on the page as `window.__voiceReport`, printed as a
table when the address has `?debug=voice`, and sent (numbers only, no words) to
`/api/voice/diag`, which writes them to the server log. Medians, in milliseconds:

| Name | What it measures |
| --- | --- |
| `endpoint_ms` | From the visitor's last sound to the voice service deciding they have finished. Set by xAI; it has no setting for it. |
| `recognition_ms` | From that decision to the visitor's words being written down. |
| `first_text_ms` | From that decision to the first words of the answer. |
| `answer_ms`, `answer_max_ms` | From that decision to the first sound of the answer. |
| `speech_first_ms` | From a reply's first words to its first sound (the speech engine's share). |
| `tool_ms`, `tools` | How long showing something on the page took, and how often. |
| `gaps`, `gap_max_ms` | Pauses heard inside a reply (0.12 s or longer), and the longest. |
| `lower_ms`, `interrupt_ms` | From the visitor's first sound over the assistant to its voice being lowered, and to it being cut. |
| `speech_failures`, `speech_failure` | Replies heard in the xAI voice because the speech engine did not deliver, and why. |
| `net_ms`, `net_lost`, `net_resent` | Round trip to the site every 4 s, how many of those got no answer, and how many speech requests were sent a second time. |
| `idle_checkins` | How often the assistant picked the conversation up after a silence. |

## Publishing: the test address and the public site

The test address `eurodigital-site-voice.vercel.app` and the public site `www.eurodigi.ai`
are the same Vercel project, so `vercel deploy --prod` moves both at once. To put a build on
the test address only:

```
npm run build && npm run test:voice
vercel deploy --prod --skip-domain --yes
vercel alias set <the address that command printed> eurodigital-site-voice.vercel.app
```

After it has been checked there, the same build goes public with
`vercel promote <that address>`.

## The Gemini engine: Gemini 4 Live

The owner, 18 Dec 2026: "i want to fully shift on gemini voice models". Google's Gemini 4 Live (one
model hears, thinks and speaks) answers every call (`engineFor` in `config/gemini.ts`), on the public
domain too since the owner's "make live in eurodigi.ai" of the same day. Only the voice comparison
page `/api/voice/lab` stays off the public domain (`labAllowedOn`).
`?engine=xai` on any page's address switches that browser tab to the earlier engine (Grok thinks,
ElevenLabs speaks), `?engine=gemini` back. The Gemini engine needs only `GEMINI_API_KEY`; the
WhatsApp pass is signed with the xAI key while that is set, otherwise with the Gemini key.

A message typed in English after a reply in another language carries a note saying so
(`typedInEnglish`): typed text has no voice to follow, and without the note it was answered in the
other language on 3 of 5 calls.

Tests: `npm run test:voice:e2e` runs on the engine the site answers with; `VOICE_ENGINE=xai` runs the
same suite on the earlier engine (its "speech:" test only runs there).

**How it speaks** is the owner's master voice prompt (`config/gemini-master.ts`, adaptations listed
at its top), closed by `onThisCall` in `config/gemini.ts`: what exists on this website and what does
not. It takes the place of the speech rules of the usual engine only; knowledge, site map, tools,
prices and safety rules are the same text (`manner` in `config/session.ts`).

**Voices and settings.** The voice menu shows `geminiVoices` when this engine is on; `&voice=<id>`
picks one by link. Server settings, all optional: `GEMINI_LIVE_MODEL`, `GEMINI_LIVE_VOICE`,
`GEMINI_LIVE_LOCALE` (see `.env.example`). Voices with ids `hi-in-…` and `en-in-…` keep an Indian
accent whatever is asked; the assistant says so.

**Comparing voices:** `/api/voice/lab` (not linked, not indexed, 404 on the public domain) lets every
voice read the same Hindi, Hinglish, regional and English lines, with scores and a blind mode.

**Languages and accents** (`config/preference.ts`). Languages change inside the running session. The
accent of English belongs to the locale a connection is opened with and Google does not let it be
changed (`contextUpdate` takes instructions and tools only), so a British, American, Australian or
Singaporean accent moves the conversation to a new connection, between two turns, from Google's
resumption handle. The call on the page goes on; what is said in those 1 to 2 seconds is kept.

**Tools.** Page tools and `set_speaking_preference` are declared `BLOCKING` (one answer, after the
result); `end_call` is `NON_BLOCKING` with a `SILENT` result.

**Files:** `api/voice/token.ts` (single-use token holding the whole setup; the key stays on the
server), `realtime/gemini-client.ts` (the client), `config/gemini-tools.ts`, `api/voice/lab.ts`.

**Numbers** of each call are logged by `api/voice/diag.ts` without any words: first sound, answer
time, interruption time, sound waiting, languages asked and answered, moves, reconnections, tokens.
`?debug=voice` also prints them, and the conversation, in that browser's own console.

**Checks:** `npm run test:voice` (no network); `VOICE_GEMINI=1 npx playwright test voice-gemini` (one
typed call); spoken calls with `node --env-file=.env.local --import tsx voice-bench/gemini-call.ts
languages|accents|barge|bye|drop|manner|facts`. What Google's service does was established with
`voice-bench/gemini-facts.ts`, `gemini-accent.ts` and `gemini-tools.ts`.

## Voice benchmark (development only)

`voice-bench/` records the agent straight from the xAI API and scores the recordings. It is not
part of the website and is not deployed. Each run costs xAI voice minutes.

- `npm run voice:bench:lines`: every xAI voice speaks the same sentences in each spelling.
- `npm run voice:bench:call -- D ara naksh`: a six-turn call with a spoken visitor (`A` and `C`
  are frozen earlier prompts, `D` is the current one).
- `python3 voice-bench/scriptedness.py voice-bench/baseline/v1-ara.json <call folders>`: how much
  of what was said is copied from the instructions or repeated between calls.
- `npm run voice:bench:consonants`: त/ट, द/ड, ध/ढ from Roman and from Devanagari text.
- `python voice-bench/score.py <folder>`: accent classifier (needs `pip install speechbrain torch torchaudio soundfile`).
- `python3 voice-bench/summarise.py`: tables in `voice-bench/results.md` and the listening page.
- `node --import tsx voice-bench/idle-cue.ts [system|user] [hinglish|english]`: what the
  assistant says when told three times in a row that the visitor has gone quiet.

## Changed from the original brief, and why

- **`open_gallery` became `open_booking`.** This site has no project galleries; the action visitors
  actually need is the booking calendar.
- **`navigate_to` has no `project_id`.** There are no property projects on this site. Industry pages
  are ordinary pages in the site map.
- **The agent does not take phone numbers or send WhatsApp messages here.** The style prompt
  supplied for it mentions `capture_lead`, `send_brochure` and `request_human_callback`; those need
  the CRM webhook addresses, which are not set up. Until then the agent says honestly that it
  cannot send anything from this demo and opens the booking calendar instead. It never says
  "bhej diya" for something that was not sent.
- **Prices.** The style prompt says never quote prices. The site publishes AI calling plans, so:
  for "what does this cost" the agent says it depends on volume and the team gives a quote; when the
  visitor asks to see pricing, it opens the published plans and reads them from the screen.
- **Accent.** What the agent writes is what the voice speaks, so every Hindi word the agent says is
  written in Devanagari (the greeting and other fixed lines too). Hindi in Roman letters was being
  read with an American accent. English sentences still have the xAI voice's own American or
  British accent: no instruction changes that. Measurements and recordings:
  `GROK_HINGLISH_VOICE_REPORT.md` and `voice-bench/listen.html`.

- **The silence check-in is timed in the browser.** The brief has the voice service do it
  (`turn_detection.idle_timeout_ms`). Its timer starts when the reply has been generated, and
  with a separate speech engine that is many seconds before the visitor has heard it, so it
  spoke into its own answer. The browser now waits 7 s from the end of the sound and then asks
  for one short line. `idle_timeout_ms` is no longer sent.
- **End of speech is xAI's decision.** Its documentation offers `server_vad` or nothing: no
  threshold, no silence length, no "semantic" mode. Measured, it decides about 0.85 s after the
  visitor's last sound. Nothing is invented around it; only the loudness of the assistant's
  voice reacts earlier (see `realtime/barge.ts`).
- **A page is shown while the assistant talks.** The first version let the words before a tool
  finish before asking for the rest of the answer, which left two to three seconds of silence
  after every scroll. With the separate speech engine the rest is asked for at once.

## Two sets of instructions

The default is the long prompt (`config/speech.ts` + `config/session.ts`). A short one
(`config/lean.ts`) is served when the page address has `?v=lean`; the choice is remembered
for the browser tab, and `?v=full` goes back. Only the name `lean` is accepted by
`/api/voice/token`. It is there to be compared by ear; keep one and delete the other.

## Putting the live demo on another industry page

Add an entry to `config/demos.ts` (the key is the industry's slug): who the visitor is, what
to be curious about, which section answers which need, any rules of that trade, three opening
lines, four buttons and the scene. The card appears on that page by itself, and the
instructions, greeting and key terms follow. Real estate, healthcare, consultancy, education and banking have one today.
`BENCH_PAGE=<slug>` runs the recorder from that page; `tests/site-map.test.ts` runs every
guard on each demo page.

## How a reply is cut for the speech engine

A reply is spoken in whole sentences: the first words wait for their sentence to end, for at
most 0.9 s (`SENTENCE_WAIT_MS` in `realtime/text-speech.ts`), and finished sentences go in one
request. This follows the owner's blind listening test of 15 Dec 2026 (whole lines 4.5 out of
5, the same voice joined from pieces 3.8). `?cut=early` on the address brings back the earlier
way (speech from the first three words) for that tab, to compare by ear; `?cut=whole` returns.
The test page is made by `node --import tsx voice-bench/listening.ts`.

## Details on WhatsApp

Set `GHL_WHATSAPP_WEBHOOK_URL` (a GoHighLevel inbound webhook) on the server and the
assistant gets the `send_whatsapp_details` tool: when a visitor asks for details on WhatsApp
it asks for the number, reads it back, and on a yes the page calls `/api/voice/whatsapp`,
which posts one JSON object to the webhook (fields listed at the top of `api/voice/whatsapp.ts`).
One send per number per call. Without the variable the assistant says it cannot send.

An industry can have a webhook of its own (the owner, 22 Dec 2026: one CRM workflow per
industry). Set `GHL_WHATSAPP_WEBHOOK_URL_<SLUG>`, the industry page's slug in capitals with
underscores (`GHL_WHATSAPP_WEBHOOK_URL_HEALTHCARE`, `GHL_WHATSAPP_WEBHOOK_URL_SAAS_COMPANY`), and
redeploy. A call that started on that industry's page then goes there; every other call, and
every industry without a webhook of its own, goes to `GHL_WHATSAPP_WEBHOOK_URL`. The industry is
in the signed pass of the call, and the webhook receives it as `industry`.

## The card

`Tower.tsx` is the 3D tower in the live demo card; its styles are in `src/index.css` under
"The live demo card as a night scene". `use-tilt.ts` leans the card towards the pointer.
The island uses `JiniFace.tsx` since 30 Dec 2026: the face of the character, from one strip of three
pictures (`public/eurojini/face.webp`: at rest, speaking, eyes shut). Redraw the strip when the head of
the character changes. `Orb.tsx` is no longer shown anywhere.
