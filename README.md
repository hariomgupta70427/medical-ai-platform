# MediAI

A general health-information platform: look up a medicine's real structure and label data, talk to it by text or voice, check symptoms against deterministic red-flag rules, and read health news — in English, Hindi, or Hinglish.

**Live:** [medical-ai-platform.vercel.app](https://medical-ai-platform.vercel.app)

MediAI gives general information, not a diagnosis, and never replaces a doctor or pharmacist.

## What it does

- **Drug lookup** — real PubChem structures (2D and an interactive 3D model), US FDA label sections and recalls, Indian brand-name resolution (Dolo, Combiflam, Pan D, and more)
- **Structural analogs & drug-likeness** — PubChem similarity search with Lipinski/Veber checks, built entirely from PubChem's own computed properties
- **Ask MediAI** — a cited chat assistant with a multi-provider fallback cascade, grounded in PubChem, openFDA and Europe PMC
- **Voice calls** — a free, real-time spoken conversation: speech-to-text, the same assistant, and text-to-speech read back, with a device-voice fallback so it always works
- **Symptom check** — deterministic red-flag detection (chest pain, breathing difficulty, stroke signs, self-harm, overdose, and more) in English, Hindi and Hinglish, with emergency and Tele-MANAS (14416) guidance that a model can never soften
- **Medicine safety check** — duplicate-ingredient and known-risk-combination warnings for a cabinet of medicines, with Indian brand names resolved to their salts
- **Health news** — headlines read live from public feeds (WHO, FDA, CDC, NIH, The Lancet, ScienceDaily, The Hindu), each credited and linked to its publisher
- **Accounts** — saved articles, a medicine cabinet, dose reminders, and full chat history (rename, delete, export)

## Stack

Next.js 14 (App Router), React 18, TypeScript (strict), Tailwind CSS, Three.js / React Three Fiber, Turso (libSQL).

LLM cascade: Groq, Gemini, NVIDIA Build, OpenRouter. Voice: Groq Whisper (speech-to-text) and Sarvam / Gemini / Groq (text-to-speech). Data: PubChem, openFDA, Europe PMC. Auth: a custom scrypt-based session, with optional Google sign-in.

## Running locally

```bash
pnpm install
cp .env.example .env    # fill in your own keys — see the file for where to get each one
pnpm dev
```

Open `http://localhost:3000`.

```bash
pnpm test        # safety rules, medicine resolution, i18n parity, voice text shaping, news parsing
pnpm typecheck
pnpm lint
pnpm build
```

## Safety, stated plainly

- Red-flag detection is a deterministic rule engine, not a model guess, and it runs *before* any AI call — an emergency is never left waiting on a provider.
- The medicine safety check is a short, hand-maintained safety net, not a complete interaction database. No finding does **not** mean a combination is safe; brand formulations change, so always check what's printed on the pack.
- Every AI answer is grounded in the cited sources shown with it; if nothing was retrieved, the assistant says so rather than guessing.
- Nothing here recommends a dose, diagnoses a condition, or replaces a doctor or pharmacist.
