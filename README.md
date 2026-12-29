# Medi-AI 2.0

A medical-information web app: look up medicines, view molecules in 3D, search research articles, and ask questions in a chat. It is a from-scratch rebuild of the older [MediAI](https://medical-ai-platform.vercel.app).

**It gives information, not a diagnosis, and does not replace a doctor.**

## Status

- **Stage:** in progress. Core features are in; safety rules, medicine checks and translations have automated tests (`pnpm test`).
- **Live link:** not deployed yet. The older version is still live at the link above.

## Features in the code

- Drug lookup with 2D and 3D molecule views (PubChem)
- Article library (Europe PMC, PubMed)
- **Medicine safety check** (no AI, runs in the browser): the same salt taken twice (for example Dolo 650 with Combiflam) and a short list of label-documented high-risk pairs
- Common Indian brand names resolved to their salts
- Side-by-side molecule comparison and similar-structure compounds
- Drug label interaction sections
- Chat that falls back across several AI providers
- Symptom triage with rule-based red-flag checks in English, Hindi and Hinglish (chest pain, breathing, stroke, self-harm, snake bite, infant fever and more), with 112 and Tele-MANAS 14416
- Voice input and output
- Accounts, saved articles, medicine cabinet and reminders
- English, Hindi and Hinglish

## Stack

Next.js 14, React 18, TypeScript, Tailwind CSS, Three.js, Better Auth, Turso (libSQL). AI providers: Groq, NVIDIA, Gemini, OpenRouter, and Sarvam for voice.

## How to run

```bash
pnpm install
cp .env.example .env    # then fill in your own keys
pnpm dev
```

Open http://localhost:3000. Other checks: `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`. The full specification is in `PRD.md`.

## Safety limits, stated plainly

- The medicine check is a short safety net, not an interaction database. No finding does **not** mean a combination is safe.
- The brand list is hand-maintained; formulations change, so users are told to check the pack.
- Red-flag detection is pattern based. Add every newly missed phrase to `tests/safety.test.ts` before fixing it.
- Hindi and Hinglish medical wording still needs review by a fluent human.
