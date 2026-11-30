# BhashaBridge
Speak your language. Understand the language.

A voice-first, two-way translator so people who speak different Indian languages can talk to each other directly. Pick a language for Person A and Person B, tap the mic, speak; the other person reads and hears the translation, then replies in their own language.

## Run (one command)
```
docker compose up --build
```
Open http://localhost:3000 in Chrome or Edge (needed for the microphone). Works with no keys. Without Docker: `node server.js` (Node 18+).

## Features
- Two-way conversation with a language per person (10 Indian languages in AI mode)
- Speech in, translated text out, spoken aloud in the listener's language
- Typed input auto-detects the script and switches the speaker's language
- Safety: confidence warnings, "Fix what I said", optional confirm-before-send for health or legal talks
- Pilot metrics: tap Understood / Not clear on each message to track the understood rate

## Auto-detect language from voice (optional key)
Set `STT_API_KEY` (any OpenAI-compatible Whisper API; Groq has a free tier). The green **Speak in ANY language** button then records, detects the language, and routes the message to the right person. Without a key it shows a "key not set" message; typed text is always auto-detected.

## Keys (optional)
Copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY` for translation between all 10 languages. Without it the app starts, shows a "key not set" message, and uses an offline phrasebook (English, Hindi, Tamil; about 19 everyday work, health and travel phrases, fuzzy-matched).

## Layout
`server.js` API and static server (no dependencies) · `phrasebook.js` offline translation · `public/cleanup.js` transcript cleanup · `public/index.html` conversation UI
