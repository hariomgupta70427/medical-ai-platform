# MediAI Rebuild — Product Requirements Document (PRD)

> **Status:** v1.0, 2026-10-31. Written to be handed, as-is, to an AI coding
> agent (Claude Code, DeepSeek, Cursor, or Codex) or dropped into the repo
> root as `PRD.md`.
> **Source project:** https://github.com/hariomgupta70427/medical-ai-platform
> (live demo: https://medical-ai-platform.vercel.app/)
> **Rule that overrides everything below:** if a requirement here conflicts
> with a free tier's live console at build time, the console wins and the
> agent must stop and report the conflict instead of silently substituting
> a paid tier, a different provider, or invented data.

---

## 0. How to use this document

### 0.1 The one-paragraph brief (paste this with the PRD)

> Rebuild MediAI from scratch as a premium, shippable, free-tier-only
> medical-information product in Next.js 14 (App Router). Keep what
> genuinely worked in the old app (PubChem drug search, molecule images,
> 3D molecule viewer, chat shell) and delete everything that was fake,
> canned, or display-only. New: Google sign-in, a real dashboard
> (history, chats, saved articles, medicine cabinet, reminders), Hindi /
> Hinglish / English across the whole site, push-to-talk voice chat,
> structured symptom triage with deterministic safety guardrails, a
> drug-interaction lookup from a real free dataset, and a multi-LLM
> fallback that never shows the user a provider error or a stall.
> Every page must look designed, not generated. Nothing may cost money.
> Nothing medical may be presented as a diagnosis.

### 0.2 How to hand this task to an AI agent

**Step 1 — Install the skills (before any code).**
See §12 for the full verified list. The minimal set is:

```bash
# Design authority — pick ONE, never both (see §12.1)
npx skills add nutlope/hallmark -g          # if the executor is Claude Code / Cursor / Codex
# OR, if the executor is DeepSeek (it has an explicit DeepSeek harness):
npx impeccable install                       # https://github.com/pbakaus/impeccable

# Next.js + UI + i18n/a11y
npx skills add vercel-labs/agent-skills      # react-best-practices, web-design-guidelines, vercel-optimize
npx skills add shadcn/improve                # audit-to-plan handoff (optional, Phase 0)

# Testing + security (pre-ship gates, §10)
# anthropics/skills -> webapp-testing (browser screenshot verification)
npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit
```

**Step 2 — Paste the handoff prompt.**
A ready-to-paste prompt for Claude or DeepSeek V4 Flash is in
`HANDOFF.md` next to this file. In short: give the agent this PRD,
tell it to work phase by phase (§11), to commit after each phase, to
never invent data, and to stop at every STOP condition instead of
working around it.

**Step 3 — How the agent must work.**
- One phase at a time. No phase starts until the previous phase's
  acceptance criteria (§11) pass.
- Every phase ends with: `pnpm build` green, `pnpm lint` green, and
  browser screenshots of every changed page (desktop + mobile).
- If a free-tier limit, licence, or API behaviour differs from this
  PRD, the agent updates this PRD's "Decisions log" (§13) with the
  live evidence and waits for the human — it does not quietly pick a
  paid alternative.
- DeepSeek-specific note: DeepSeek V4 Flash is fast and cheap, but it
  is a weaker planner than Claude for a multi-phase rebuild. Mitigate
  by (a) giving it one phase per session, (b) using `shadcn/improve`
  style self-contained plans per phase, (c) requiring the §10
  verification gates before it proceeds, and (d) keeping Hallmark as
  portable SKILL.md text (Hallmark does not name DeepSeek as a
  supported harness; Impeccable does — prefer Impeccable for a
  DeepSeek run).

### 0.3 What "done" means for this whole project

A stranger can, without any help from the developer: sign in with
Google, search a drug and see real PubChem data, open a molecule in
3D, ask a question in Hindi by voice and get a spoken, cited answer,
see their past chats and saved articles on a dashboard, set a
medicine reminder, check two drugs for interactions, and read a
triage card that says clearly what to do next — including "go to
emergency now" when red flags appear. Every one of those flows works
on a phone, on a slow connection, with JavaScript's model downloads
at zero on first load, and with no page that shows a fake result.

---

## 1. Product vision and non-goals

### 1.1 Vision

MediAI is a **general health-information assistant**, not a doctor.
Its job is to help a person understand a medicine, a molecule, or a
symptom — with sources, in their language, by text or voice — and to
route them to real care when something looks urgent. The product
quality bar is: *would a hiring manager believe a real team shipped
this, and would a real user trust it with a health question?*

### 1.2 What this product is NOT (non-goals — do not build these)

- Not a diagnosis engine. Never output "you have X".
- Not a prescription or dosing advisor. Never give a personal dose.
- Not a doctor directory or booking system for India (no free Indian
  API exists — see §8.4). Link out; do not fabricate listings.
- Not a pill identifier from photos (no free pill-image API verified).
- Not an Indian brand / MRP / price lookup (US sources do not cover
  Indian brands; Indian APIs found are commercial).
- Not a lab-report diagnosis or risk score (OCR misreads digits;
  interpretation needs a clinician).
- Not a real-time phone agent in v1. Voice is push-to-talk (§6).
- Not a patient-records system. No real patient data, no HIPAA claim.
  No free tier in this stack is HIPAA-eligible.

### 1.3 The old app: keep / delete (from the code audit, 2026-10-31)

**Keep (they genuinely worked):**
- PubChem search, properties, CID lookup, SMILES resolution
  (free, no key, throttled).
- Molecule images: PubChem PNG first, RDKit-WASM SVG fallback, cache.
- 3D molecule viewer shell and the chat UI shell (markdown rendering,
  SMILES extraction from backticked text into an inline molecule image).
- Small, readable codebase (~2,700 lines of app/lib code) — a rebuild
  is weeks, not a rewrite from zero.

**Delete (fake, canned, or display-only — do not port these):**
- `/api/explanation` canned examples (Aspirin / Ibuprofen /
  Paracetamol only, defaulting to Aspirin for anything else).
- The "LLM fallback" that was a template, and the misnamed
  `DEEPSEEK_API_KEY` that actually called OpenRouter `gpt-4o-mini`.
- Dead `lib/drugbank.ts` (never imported by any route).
- "Implemented" badges for RDKit, DeepChem, MedCAT on the Tools page.
- Placeholder RDKit property values (identical logP/TPSA/MW for every
  molecule when the Python backend is off) and unlabelled placeholder SVGs.
- The 20-name keyword "drug extraction" (substring matching, not NLP).
- Research search + newsletter forms that submit nowhere; Contact
  form that submits nowhere (and its personal-email placeholder).
- Orphan `/drugs-simple` page; duplicate `globals.css`;
  package name `my-v0-project`; unsourced home stats (75% / 90% /
  30+ / 3.5×) — source them or drop them.
- Any claim of protein folding, docking, diagnosis, or "AI doctor".

---

## 2. Design system — premium, not AI-generated

### 2.1 The bar

Every page must pass this test: *could this screenshot be mistaken
for a generic AI template?* If yes, it fails. Specific tells to
eliminate (the Hallmark "slop" list, in plain language): eyebrow
label above every heading, one coloured word in every headline,
purple/blue gradient hero, rainbow palette, emoji bullets, a hero
that fills the screen with nothing in it, identical card grids on
every page, and a form that says "thanks" without sending anything.

### 2.2 Design authority (pick ONE)

- **Primary, Claude/Cursor/Codex runs: Hallmark**
  (https://github.com/nutlope/hallmark, MIT). 50 material-based
  themes, a hard floor (contrast, focus states, reduced motion, no
  invented facts, working phone layout), browser linting at eight
  widths, `/hallmark audit` and `/hallmark redesign` commands.
  Install: `npx skills add nutlope/hallmark -g` (Node 18+; browser
  checks need `puppeteer-core` + Chrome, otherwise only static
  checks run).
- **Primary, DeepSeek runs: Impeccable**
  (https://github.com/pbakaus/impeccable, Apache 2.0). 24 commands,
  62 deterministic detector rules (no LLM, no API key), `audit`
  ranking findings P0–P3, and an explicit DeepSeek harness folder.
  Install: `npx impeccable install`.
- **Never install Hallmark + Impeccable + frontend-design together.**
  They overlap and give conflicting rules. One primary design skill,
  plus the Vercel `web-design-guidelines` skill for a11y/i18n review
  (§12).

### 2.3 Visual system (decisions, not suggestions)

- **Palette:** one neutral ground (ink / warm paper, not pure white
  glare, not dark-mode-by-default), one accent colour used sparingly
  (teal or deep green reads "medical" without reading "tech demo"),
  colour spent on data (triage urgency, chart values), never on
  decoration. No gradients as backgrounds. Dark mode supported, but
  designed, not auto-inverted.
- **Typography:** one grotesque sans for UI + wordmark, one serif or
  humanist face for long-form article/answer text only. Two fonts
  max. Tightened tracking on the wordmark. Real hierarchy: pages
  must not all start with the same H1 size + centred paragraph.
- **Layout variety:** the app is an app, not a landing page. Home
  (editorial + interactive hero), Dashboard (quiet panels, aligned
  figures), Chat (single-column conversation), Drug detail (data
  table + viewer), Articles (reading list). Different page shapes,
  one system. No page may be "hero + 3 features + CTA + footer".
- **Motion:** Motion (MIT, `motion/react`) for UI reveals and
  section entrances + Lenis (MIT) for smooth scroll, optional.
  GSAP + ScrollTrigger only if a pinned, scrubbed hero sequence is
  actually designed — note GSAP is free for commercial use since
  30 Apr 2025 but under a proprietary "No Charge" licence, not MIT;
  record that in the repo's licences note. Every animation needs a
  `prefers-reduced-motion` fallback. No animation may block content
  or input.
- **Components:** shadcn/ui (MIT, copy-paste, Radix + Tailwind) for
  all functional UI — search, tables, chat, forms, dashboard panels.
  At most 2–3 animated accents from Magic UI (MIT) or Aceternity
  (free tier: 100+ free components, copy-paste; do not resell them
  as a library) — one hero background effect, one bento/feature
  treatment, then stop. Stacking spotlight/beam/aurora effects is
  exactly the generated look.
- **Icons:** Lucide only (ISC, 24×24 grid, 2px stroke), one stroke
  system everywhere, including the logo mark (§2.5).

### 2.4 Hero: real, relatable, interactive (not a generic animation)

**Primary choice — zero licence risk, and it matches the product:**
a **procedural ball-and-stick molecule built in code from the app's
own PubChem data** (atoms + bonds from a real CID, e.g. aspirin or
caffeine), rendered with React Three Fiber + drei, draggable /
rotatable, with atoms highlightable from search. It is real data,
interactive, and it cannot be accused of being stock art.

**Alternative, if a scanned model is wanted:** a named CC BY model
from Sketchfab, credited in the footer, decimated and
Draco-compressed before shipping. Candidates found in research
(licence is PER MODEL — re-check at download, attribution where
CC BY is a shipping requirement, not a nicety):
- "DNA double helix" by SamerSamir — CC Attribution, 54.8k triangles
  (lightest credible hero candidate):
  https://sketchfab.com/3d-models/dna-double-helix-d01693952c5a4c9080e778c91080f93e
- "DNA Smoother Mesh" by KageG — CC Attribution, 37.4k triangles:
  https://sketchfab.com/3d-models/dna-smoother-mesh-16372395afcf4cb9a9209f77e865caac
- "Small Molecule | Imatinib | 2HYY" by Alexandros Sigaras —
  CC Attribution (from NIH 3D entry 3DPX-003215):
  https://sketchfab.com/3d-models/small-molecule-imatinib-2hyy-just-ligand-8256c73b416b43519958bb82a9dfca93

**Do NOT use:** "Whole Human Heart" / brain / heart-chamber scans
marked CC BY-NC-SA or CC BY-NC-ND (non-commercial, no-derivatives
or educational-only) at 1–2.4M triangles — unusable commercially
and a bad hero asset at that weight regardless of licence.
NIH 3D (https://3d.nih.gov/terms) is per-entry licensed, NOT blanket
public domain — check each entry. Poly Haven (https://polyhaven.com/license)
is CC0 but props/lighting, not anatomy — use it for HDRI lighting
and PBR textures to make the hero molecule look premium, not as
hero content. BioDigital Human is a hosted viewer, not a
downloadable library — link out at most, never extract from it.

**Hero engineering constraints (hard):**
- Hero GLB, after decimation: ≲100k triangles, one 1K texture max.
- Canvas lazy-loaded, `ssr:false` inside a Client Component wrapper;
  the page itself stays a Server Component.
- `dpr={[1, 1.75]}`, rendering paused when off-screen.
- Always ship a static fallback (poster image / CSS composition) for
  no-WebGL and `prefers-reduced-motion`.
- **No Spline for the hero.** Spline free exports carry a watermark
  (https://spline.design/pricing) — a watermark defeats "premium".
- `<model-viewer>` (Google, `@google/model-viewer`) is acceptable as
  a fallback viewer on the molecule detail page (one tag, GLB,
  camera controls, auto-rotate), not as the hero — it gives no scroll
  choreography or per-atom interactivity, and its component licence
  must be verified from an official page before shipping.
- React Three Fiber version note: R3F v9 needs React 19 — the
  rebuild targets Next.js 14 / React 18, so use R3F v8 unless the
  stack is deliberately upgraded to React 19 first (a decision, not
  an accident).

### 2.5 Logo and favicon (the "poor and unprofessional" fix)

**Rules (these are the difference between designed and generated):**
1. One focused idea, not a collage. No generic hexagons + circuits +
   swooshes + arrows. For this app, one idea only: **a flat benzene-ring
   hexagon outline with a single bond-line break**, executed as flat
   geometry, not a glowing 3D render.
2. Simple geometric mark + wordmark, separable — the icon must work
   alone for app icons and favicon slots. 2–3 colours max, 1–2 fonts.
3. Design for 16px first. It must read at 16px favicon scale and
   survive monochrome. Test at 16px, 32px, 128px, and display size,
   on light and dark. If it needs a gradient, glow, or fine detail
   to read, it fails.
4. Avoid named AI-era tropes: swooshes, generic gradient pill logos,
   hexagons + radial gradients, pastel cloud shapes, purple/blue
   gradient orbs, glowing molecule clipart, rainbow palettes.
5. Typography carries the brand — a confident wordmark alone (one
   strong typeface, tightened tracking) is a legitimate premium
   choice if the mark route stalls.

**Favicon pipeline (free):** design the mark as SVG → RealFaviconGenerator
(free, complete multi-platform pack + HTML snippet) → ship
`favicon.ico` (16×16/32×32), `apple-touch-icon` (180×180), PNG
192×192/512×512, SVG favicon first with PNG fallback. Favicon.io is
a faster, less exhaustive alternative. The agent must screenshot a
real browser tab at 16px before the logo is accepted — a logo that
has only been seen at display size is not accepted.

### 2.6 Page-by-page design intent

| Page | Shape, not template |
|---|---|
| Home | Editorial + interactive molecule hero (not full-screen empty hero). Proof strip: real capabilities with live numbers from the app's own data (e.g. "PubChem compounds reachable", not invented stats). One "try it" interaction on the page itself. |
| Dashboard | Quiet panels, aligned figures, data-first. No marketing copy. |
| Chat | Single column, generous line length, triage card as a distinct object, sources as footnotes, voice button as a first-class control, not an icon lost in a toolbar. |
| Drug detail | Data table + 2D/3D viewer side by side, label sections as an index, not a wall of text. |
| Articles / Library | Reading list with citations, saved state, filters that actually filter. |
| Auth | One calm card, Google button first, email second, no stock photo, no "welcome back" illustration. |
| Triage result | A card with urgency, action, and next steps — visually distinct from chat prose, never buried in a paragraph. |

## 3. Architecture and stack (locked decisions)

| Layer | Choice | Why / constraint |
|---|---|---|
| Framework | Next.js 14, App Router, TypeScript, Tailwind | Keep the old app's stack; upgrade React only as a deliberate decision (§2.4). |
| UI primitives | shadcn/ui (Radix + Tailwind), Lucide icons | §2.3. |
| Auth | **Better Auth** (MIT library, unlimited users, Google OAuth, 2FA/passkeys included) | §4. |
| Database | **Turso (libSQL/SQLite)** | §5. Auth + DB are chosen together (§5.4). |
| Object storage | **Cloudflare R2** (files, exports, images; DB stores key/URL/hash only) | §5. |
| Quota ledger / circuit breaker | Turso table (not a new vendor) | §7.5. No Redis required in v1. |
| Chat LLM | Cascade in §7 (Groq → NVIDIA → Gemini → OpenRouter `:free` → degraded) | §7. |
| Voice | Push-to-talk: Groq Whisper → LLM → Sarvam Bulbul V4 Flash, fallbacks in §6 | §6. |
| i18n | next-intl, `[locale]` routing, `en` / `hi` / `hi-Latn` (Hinglish) | §8. |
| Search / RAG | Turso FTS + build-time indexed corpus (MedlinePlus topics, Europe PMC abstracts, openFDA label snippets as links/metadata, not republished monographs) | §8.3. |
| Hosting | Vercel (git-push deploys; `vercel-optimize` skill to stay inside free limits) | Free tier is personal/non-commercial — commercial use later requires Pro; record this, do not hide it. |
| Package manager | pnpm (locked). Node 20+. | Agent must not switch managers mid-build. |

**Forbidden in v1:** Supabase as backend (idles/pauses — the user's
explicit exclusion, and the reason §5 exists), Oracle Cloud (server
unavailable — user's explicit exclusion), any paid tier, any API key
in browser code, any new vendor added without a §13 log entry.

## 4. Auth — sign-up / login, with Google

### 4.1 Decision: Better Auth + Turso (primary)

Better Auth is a self-hosted MIT library: no per-user meter, unlimited
users, Google OAuth via your own Google client ID/secret, 2FA and
passkeys included, first-class Next.js App Router support
(middleware, Server Actions, `toNextJsHandler()`). It never "sleeps"
because it is a library, not a service — uptime then depends on the
host + DB, which is why §5 matters. It also means the sign-in UI
strings are yours, which is exactly what Hindi/Hinglish/English auth
needs (no vendor-hosted page in English only).

**Comparison that led here (research, Oct 2026 — re-check at build):**
- Clerk Hobby: free to 50,000 monthly *retained* users (a user counts
  only if they return ≥24h after sign-up; the old 10,000 tier ended
  5 Feb 2026), Google built in, no idle/sleep policy found, but MFA /
  passkeys / custom sessions / branding removal are Pro-only and
  Hobby sessions are fixed at 7 days.
- Firebase Auth: 50,000 MAU no-cost, but enabling Identity Platform
  caps Spark at 3,000 daily active users, phone/SMS is always billed,
  and Cloud Storage for Firebase dropped Spark support (Blaze
  required) — a trap if files are needed.
- Appwrite Cloud Free: 75,000 MAU, but 1 DB / 1 bucket / 5 functions
  and 2 GB total storage bite before MAU does.
- Kinde Free: 10,500 MAU, branding kept; Stytch: $0 base, 10,000 MAU;
  Logto Cloud Free: 50,000 MAU + 50,000 tokens, MFA/RBAC/organisations
  paid. Auth.js/NextAuth v5: $0, no cap, but 2FA/organisations are
  built by you (one secondary source claims maintenance mode since
  early 2026 — unverified, do not cite it as fact).

**Fallback, if the team refuses to own a DB:** Clerk Hobby
(50,000 MRU). The PRD's auth code must be written so the session
abstraction survives that swap (session → user_id, never vendor
objects leaking into business logic).

### 4.2 Auth requirements

- Routes: `/login`, `/signup` (one calm card each, §2.6), Google
  button first, email + password second. Email verification for
  email sign-ups; password reset via email. No phone/SMS auth in v1
  (always billed somewhere).
- Sessions: server-side, HttpOnly cookies, short-lived access with
  rotation on password change. Every data query filters by
  `user_id = session user` — Turso/SQLite has no Row-Level Security,
  so this is an **application-level invariant, tested** (§10), not a
  database feature. A query without a user filter is a bug, full stop.
- Protected routes: `/dashboard`, `/chat` history, `/library/saved`,
  `/cabinet`, `/reminders`, `/settings` — middleware redirects to
  `/login` with a return URL. Public routes: home, drug search,
  drug detail, articles (reading), triage demo without saving.
- Account page: change password, delete account + all user data
  (hard delete, confirmed by re-typing email), export my data
  (JSON download — and optionally the Telegram export in §5.5),
  "what I remember about you" panel with per-item delete (§8.2).
- No auth vendor branding, no auth page stock photo, no social
  buttons beyond Google in v1.

## 5. Data — a database that does not idle, and what Telegram is for

### 5.1 Decision: Turso (libSQL) + Cloudflare R2

Turso is the only option found that is simultaneously $0, no
idle-pause, no scale-to-zero cold start for new users, with 5 GB
headroom, usable from a normal Next.js server (HTTP/libSQL driver —
no Postgres connection-pool problem on serverless). History, chats,
saved articles, and triage records are small text rows — exactly
what SQLite handles (indexed `user_id, created_at`, FTS search,
joins). R2 holds files/exports/images; the DB stores only
key/URL/hash.

**Why not the others (research, Oct 2026 — re-check at build):**
- Neon: compute suspends after 5 min idle on Free (cannot disable);
  measured ~1,242 ms cold start from India after idle (hot ~58 ms);
  a never-idle DB needs ~180 CU-hours/month vs 100 free — it does
  not last the month. Rejected for the "does not idle" requirement.
- MongoDB Atlas M0: pauses after 30 days with zero connections.
  Fails the strict test.
- Firebase Firestore Spark: 1 GiB, 50,000 reads/day, 20,000
  writes/day hard daily caps; no free file storage (Blaze required).
- Appwrite Cloud Free: 2 GB shared across DB + files, no backups.
- Convex Free: 0.5 GB DB — the smallest real cap, proprietary model.
- PlanetScale: no free tier (removed Apr 2024). Excluded.
- PocketBase: excellent technically (SQLite + files + auth in one
  binary) but needs a VPS (~$5–10/mo) — not $0 hosted.
- Upstash Redis: cache/session/rate-limit only, never the DB.
- Cloudflare D1 + R2: the fallback if Turso is unacceptable
  (D1: 500 MB/DB, 5 GB/account, single-threaded, 2 MB max row,
  awkward from Vercel via Worker binding, not a connection string).

**Turso risk, stated plainly:** Turso was acquired by / joined
Supabase on 2 Oct 2026; pricing was reported unchanged 11 Oct 2026
but no long-term price commitment is published. Mitigation is
mandatory, not optional: **nightly SQLite dump/export** (automated,
stored in R2 + downloadable by the human) so a move to D1 or
PocketBase is a file copy. The PRD's §5.4 pairing and this export
are what make the Turso choice defensible despite the acquisition.

### 5.2 Data model (Turso, libSQL/SQLite)

```sql
-- All user-owned tables carry user_id; every query filters on it (§4.2).
users            (id TEXT PK, email TEXT UNIQUE, name TEXT, locale TEXT DEFAULT 'en',
                  created_at TEXT, last_seen_at TEXT)
sessions         (per Better Auth's own schema — do not hand-roll)
conversations    (id TEXT PK, user_id TEXT, title TEXT, locale TEXT, created_at TEXT, updated_at TEXT)
messages         (id TEXT PK, conversation_id TEXT, user_id TEXT, role TEXT, -- user|assistant|system
                  content TEXT, triage_json TEXT NULL, sources_json TEXT NULL,
                  provider TEXT NULL, degraded INTEGER DEFAULT 0, created_at TEXT)
triage_records   (id TEXT PK, user_id TEXT, symptoms_json TEXT, urgency TEXT, -- self-care|see-doctor-soon|urgent|emergency
                  red_flags_json TEXT, created_at TEXT)   -- pseudonymised: NO name, phone, or free-text identifiers
saved_articles   (id TEXT PK, user_id TEXT, source TEXT, external_id TEXT, title TEXT,
                  authors TEXT, journal TEXT, year INTEGER, url TEXT, abstract TEXT, created_at TEXT)
cabinet_items    (id TEXT PK, user_id TEXT, drug_name TEXT, dose_text TEXT, -- as typed by the user, never prescribed by the app
                  start_date TEXT NULL, end_date TEXT NULL, notes TEXT, created_at TEXT)
reminders        (id TEXT PK, user_id TEXT, cabinet_item_id TEXT NULL, title TEXT,
                  time_of_day TEXT, days_json TEXT, taken_log_json TEXT, created_at TEXT)
quota_ledger     (provider TEXT, model TEXT, day TEXT, requests INTEGER, tokens INTEGER,
                  PRIMARY KEY (provider, model, day))
circuit_breakers (provider TEXT PRIMARY KEY, failures INTEGER, opened_at TEXT NULL, state TEXT)
```

Notes: triage records are pseudonymised by design (no name/phone);
analytics store counts and categories only, never raw health text
(§8.2). FTS5 virtual tables on `messages.content` and
`saved_articles.title/abstract` for dashboard search.

### 5.3 Dashboard (after login)

One dashboard, quiet panels, data-first (§2.6). Sections, each with
a real empty state (not a placeholder chart):
- **Recent chats** — title, locale, last message, date; click to
  resume (full history loads, not just the last turn).
- **Triage history** — date, urgency badge, symptoms summary,
  red-flag indicator, link to the full conversation. Never a
  diagnosis label.
- **Saved articles** — citation, source link, saved date, filter by
  source/topic; unsave in one click.
- **Medicine cabinet** — saved drugs, user-typed doses, start/stop,
  notes, JSON export, print-friendly list to show a doctor.
- **Reminders** — schedule, taken/missed log, missed-dose list on
  open (§8.1 for the best-effort warning that must be shown here).
- **My data** — quota dashboard (§7.5, reframed for the user as
  "AI usage today"), export, delete account (§4.2).
- Dashboard search across chats + articles (FTS). Dashboard must
  work with zero data (new user) without looking broken.

### 5.4 Why auth + DB are one decision

Better Auth needs a DB; Turso provides it. If the DB slept, auth
would break. That is why the PRD locks them as a pair and why the
"does not idle" test (§5.1) is an auth requirement, not just a
storage preference. Any proposal to swap one without the other
must re-prove the pair.

### 5.5 Telegram: backup/export channel ONLY — never the database

**Verdict: never as primary DB. Usable only as an encrypted
backup/export channel, never for triage/health data as a system of
record.**

Why, concretely: Bot API caps files at 20 MB download / 50 MB
upload (a local `telegram-bot-api` server raises this to 2 GB);
MTProto (user-client protocol) reaches 2 GB/file with parallel
chunks but logs in as a user account, needs session handling, and
carries flood-wait/ban risk. There is no SQL, no joins, no
transactions, no schema, no indexes — retrieval is scrolling or
manual hashtags; a `file_id` link is short-lived (one source: ≥1
hour, then re-fetch). Rate limits (~30 messages/sec globally per
bot, ~1/sec per chat, ~20/min per group, with 429 + `retry_after`;
MTProto flood waits can be minutes to hours). Privacy: cloud chats
are stored on Telegram's servers and are **not end-to-end
encrypted** (only Secret Chats are E2E, and those are not
cloud-accessible); accounts inactive ≥6 months can be deleted with
all messages. No SLA, no backup guarantee, no India data-residency
control.

**Shippable Telegram use (the only one allowed in v1):**
nightly encrypted JSON/NDJSON dump of the user's own data, split
into <20 MB (Bot API) chunks, posted to a private, member-free
channel as a cold backup, plus bot alerts (e.g. "your export is
ready"). If the real DB dies, a Telegram channel gives opaque blobs
to re-parse — it cannot answer "show this user's last 20 chats"
without a full scan, and the UI must never pretend otherwise.
A new Oct 2026 "Telegram Serverless" runtime with a built-in SQLite
DB for bots is restricted to Telegram's SDK with no documented
export — treat as unverified, do not design around it.
"Without any limit" does not exist on any free tier — the PRD
claims generous, bounded limits with a documented fallback, never
unlimited.

## 6. Voice — conversational, Hindi/English/Hinglish, without a heavy page

### 6.1 The local-model question, answered with numbers

**Yes — a local model makes the site heavy and laggy if it is
loaded eagerly, so v1 does not do that.** Quantified from research
(quote quantization with size, or the number is meaningless):
- Whisper Tiny (browser, q8): ~39–45 MB; Base (q8): ~74–80 MB
  (up to ~145 MB fp32); Small (q8): ~244–250 MB. Mobile: Base is
  desktop-only in one tool (Tiny only on phones). WASM CPU is
  markedly slower than WebGPU; one write-up puts browser inference
  ~5× slower than native GPU.
- Kokoro (browser, q4): ~305 MB (fp32 ~326 MB), ~2 GB RAM.
- Whisper Base + Kokoro together (a full on-device voice loop):
  **~380–385 MB on first voice use**, ~2–3 GB peak RAM — plus the
  ONNX/WASM runtime itself. On a mobile connection that is minutes,
  not milliseconds, before the first spoken reply.
- Chatterbox browser ONNX: ~1.6 GB, WebGPU + ~8 GB RAM, desktop
  only — never ship in a browser page.
- What "laggy" means, in order: (1) first-visit download, (2)
  cold-start inference (model load + WASM compile + first
  transcription/synthesis takes seconds on CPU), (3) sustained CPU
  / battery drain, (4) cache eviction — browser model caches are
  not guaranteed permanent, so "download once" is not a promise.

**Lighter architecture (v1):** the browser ships only a recorder +
audio player — **0 MB of model weight on initial page load**.
Models stay server-side (cloud APIs) or are lazy-loaded later.

### 6.2 Voice stack (v1, push-to-talk — not always-listening)

```
User taps mic → record clip (push-to-talk)
  → Groq Whisper-large-v3-turbo (STT, free tier)
  → existing text chat LLM + triage/RAG (unchanged, §7)
  → Sarvam Bulbul V4 Flash (TTS, ₹100 free credit, then PAYG)
  → streamed audio reply + transcript shown as text
Fallback if Sarvam credit exhausts: server-side Kokoro (Hindi voice)
  — or, if no server exists yet, browser speechSynthesis / Web Speech
  API as a degraded fallback, clearly labelled as such.
Optional upgrade later (NOT v1): Gemini Live API for true
  interruptible real-time conversation, behind the same mic button,
  server-proxied.
```

Why this stack: strongest available free-ish Hindi/Hinglish
(Groq Whisper free at 8 hrs audio/day; Sarvam Bulbul is the only
TTS in this set with explicit, marketed Hinglish code-switching
and native Indian voices); actually free to start and honestly
bounded (Groq free needs no card; Sarvam's ₹100 credit covers
roughly 10,000 chars of Bulbul V4 Flash at docs PAYG rates
₹1/1,000 chars — ~10–20 short spoken replies — then paid, so the
fallback matters); turn-based fits a medical app better than fake
real-time (push-to-talk gives a transcript to show, audit, and
feed into triage guardrails; true real-time is worse for
auditability and harder for safety guardrails); no new
infrastructure (no Python agent server, no GPU server, no
Vercel-incompatible model hosting — two API calls from existing
Next.js route handlers).

**STT/TTS details the agent must respect:**
- Groq Whisper: 20 req/min, 2,000 req/day, 7,200 audio-sec/hr,
  28,800 audio-sec/day, 25 MB max file on free tier. (OpenAI's own
  Whisper API has no free tier — $0.006/min from the first minute.
  Do not confuse the two.)
- Sarvam: Bulbul V4 Flash, 11 languages incl. Hindi + Indian
  English, 83 voices / 224 styles, sub-250 ms streaming claimed;
  Saaras STT (fallback STT): 22 scheduled Indian languages +
  global English, <150 ms first-token claimed, ₹0.49/min.
  Pricing conflicts to resolve at build time: docs PAYG
  (Bulbul V4 Flash ₹1/1,000 chars; V3 ₹3/1,000 chars) vs marketing
  pages (₹20/10,000 chars, half-price offer to 12 Nov 2026);
  free credit ₹100 (docs) vs 1,000 credits (older secondary pages).
  **Dashboard rate at build time is authoritative.**
- Browser Web Speech API: zero weight, weakest guarantee — built-in
  recognition, Hindi `hi-IN` locale exists, but accuracy, Hinglish
  handling, browser availability, and whether audio leaves the
  device are browser/vendor-dependent and not verified from an
  official spec. Zero-cost fallback, not primary STT.
- Kokoro caveat: in the main browser integration, English is fully
  local after download, but **non-English text (including Hindi) is
  sent to a phonemization API** — waveform stays local, text does
  not. So "browser Kokoro = fully offline Hindi" is false for that
  integration; server-side Kokoro (FastAPI) is the fully-local Hindi
  route. Kokoro v1.0: 8 languages / 54 voices, Apache-2.0, no quota
  if self-hosted.

### 6.3 OmniVoice — what it is, and why it is NOT the v1 voice

OmniVoice is three different things, and none is a ready
conversational voice agent. Do not buy/build "OmniVoice" as a
single product:
- **(a) k2-fsa OmniVoice, the model** — open-source, massively
  multilingual **turn-based TTS model only** (not STT, not an LLM,
  not a live conversation loop). Single-stage diffusion LM,
  Qwen3-0.6B backbone, ~581,000 hours / 646 languages, 24 kHz,
  zero-shot cloning from a 3–25 s clip. Repo:
  https://github.com/k2-fsa/OmniVoice (PyPI `omnivoice`, HF
  `k2-fsa/OmniVoice`). Usable only as the voice-output half of a
  pipeline, behind separate STT + LLM. Needs a Python/GPU server —
  not a browser model, not a Next.js drop-in.
- **(b) OmniVoice Studio, now VoiceStudio** — a desktop app
  (dictation, cloning, dubbing), AGPL-3.0. Irrelevant to a web app;
  do not cite its desktop "free, no limits" claims as web costs.
- **(c) omnivoice.app** — a separate hosted service, free trial
  credits after sign-up, then credit packs. Unrelated to (a)/(b);
  pricing not verified. Not a free tier for production.

Key conflicts: speed RTF 0.025 (40× real-time) is **on GPU**, not a
browser/phone figure; hardware: typically 16 GB+ VRAM for float16
vs ~2 GB for an optimised Triton variant (not stock) — budget on
16 GB+; licence: code Apache-2.0 but weights reported as
CC-BY-NC (non-commercial) in one analysis — **commercial-use status
unverified, do not claim "free for commercial use"**; Hindi/Hinglish
quality: no benchmark, WER, or code-switching test found.
**Decision: skip OmniVoice for v1.** Revisit only as a server-side
TTS experiment after the §6.2 stack ships, with licence + Hinglish
tests passed first.

**Other voice options, ruled out with reasons (do not re-litigate
without new evidence):** Qwen3-TTS (Apache-2.0, streaming, cloning)
— **no Hindi** (10 languages, Hindi absent; a community Hindi LoRA
is an experiment, not support). Sesame CSM-1B — English-first,
consumer demo bans commercial use, GPU-gated, no Hindi evidence.
Chatterbox — 23+ languages incl. Hindi, MIT, best open cloning,
but 500M params and a 1.6 GB browser build: server-side only, later.
Piper — lightest (~21–137 MB/voice; ~60–75 MB per Hindi voice in
browser tools) but Hindi status is community-claimed, not verified
from the official catalogue; intelligible, not natural. Vapi /
Retell — one-time trial credits only ($5–$10, conflicting for Vapi;
$10 for Retell), then ~$0.08–$0.31/min — not a free default.
LiveKit Agents + Pipecat — real-time frameworks (Apache-2.0 /
BSD-2-Clause), not models; LiveKit Cloud $0 tier includes 1,000
agent minutes, then $0.01/session-minute + model costs. Over-
engineering for v1 push-to-talk; revisit only if true barge-in
conversation is required. Gemini Live — best free real-time entry
for a demo (stateful WebSocket, audio-in → audio-out, interruption;
docs list 99 languages incl. Hindi and 9 other Indian languages,
mid-conversation switching as a design goal; Hinglish quality
listed, not proven; no published minute cap found — do NOT use a
"500 minutes/month free" figure from one low-authority blog;
server-side proxy required, never expose a Gemini key in the
browser; free-tier data-use terms apply — keep real health
voice/text off free-tier Gemini where possible).

**First voice validation step (before committing to any stack):**
a Hinglish test script — the same 10 mixed Hindi/English sentences
across STT + TTS — because no source benchmarked Hinglish
code-switching for Whisper, Kokoro, Chatterbox, OmniVoice, or
Gemini Live. Sarvam is the only vendor claiming it natively.

## 7. LLM fallback — fast, invisible, never an error screen

The user gave the backend full freedom here, with one hard
constraint: **no delay or error on the frontend.** This section is
the contract that delivers it. Timeouts below are engineering
budgets for this app, not provider-published numbers — chosen so
the worst case still feels fast and a slow provider is abandoned
instead of blocking the UI.

### 7.1 Ordered cascade (one attempt per provider per request)

Failover IS the retry. No per-provider retry loops inside a single
user request — they multiply latency and burn the very quota that
is exhausted. Do not fire all providers in parallel — it burns
6× quota for one answer.

| Order | Provider / model | Why here | Per-attempt timeout |
|---|---|---|---|
| 0 | Cache first (§7.4) | 0 LLM calls, ~ms | 300 ms lookup budget |
| 1 | Groq `gpt-oss-20b` | Fastest, smallest, cheapest quota burn | First token 6 s; total 20 s |
| 2 | Groq `gpt-oss-120b` or `qwen3.8-27b` | Fresh per-model quota pool; stronger answer | First token 8 s; total 25 s |
| 3 | NVIDIA `deepseek-v4.1-flash` or `glm-5.3-flash` | ~40 RPM burst headroom, different failure domain | First token 12 s; total 30 s |
| 4 | Gemini Flash-Lite (console-chosen ID) | Independent provider, different quota clock (Pacific midnight) | First token 10 s; total 25 s |
| 5 | OpenRouter `:free` (live-roster pick) | Breadth safety net | First token 12 s; total 30 s |
| 6 | Degraded non-LLM answer (§7.6) | Never an error screen | Immediate |

**Total-budget rule:** cap the whole cascade at **~30 s
server-side** (abort remaining legs once the budget is hit and
serve degraded). Do not run all legs to their individual timeouts
sequentially — that sums to >2 minutes. Enforce with a single
deadline + `AbortController` per leg; a leg that misses its
first-token timeout is abandoned, not awaited.

**Streaming strategy — the mid-stream trap:** failover only works
cleanly **before the first token**. Once streaming starts, a
provider failure cannot be swapped invisibly (OpenRouter's own
streaming doc proves it: post-commit errors arrive as in-stream
events on a 200). So for this app (short chat/explanation answers),
use **Mode A (recommended): server runs the cascade non-streaming,
then the client reveals the completed text progressively
(typewriter)** — the UI feels streamed, but failover is invisible
and total. Use **Mode B (true streaming) only for long chat**:
stream the winning provider only, buffer nothing user-visible
until first token arrives, and if it dies mid-stream, keep the
partial text, mark it incomplete, and offer Retry — never silently
restart from a different provider mid-answer (that produces a
Frankenstein answer, dangerous in a medical context).

### 7.2 Provider free limits (re-check in each console at build time)

- **Groq (primary).** Current roster, Oct 2026:
  `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`:
  30 RPM, 1,000 RPD, 8,000 TPM, 200,000 TPD each, **per
  organisation, not per key** (extra keys do not multiply quota).
  Streaming: yes, OpenAI-compatible `stream: true`. On exhaustion:
  HTTP 429; RPM breach carries `Retry-After`; daily breach says
  e.g. "Daily request limit reached" and no retry within the day
  helps (reset midnight UTC). Headers
  `x-ratelimit-remaining-requests/tokens` let you predict a 429
  before it lands. **Do not build on Llama IDs** — Llama models
  were retired from Groq free plans Aug 2026; older figures
  (14,400 RPD / 500,000 TPD for `llama-3.1-8b-instant`) are stale.
  No card required.
- **NVIDIA Build (second).** Official-adjacent page: up to 40 RPM
  for most models, no per-token billing, personal limit shown in
  the dashboard. Independent Oct 2026 test: credits are gone,
  verification dialog says "Unlimited API requests without daily
  limits", ~40 RPM/key, cannot be officially raised on free tier.
  **Conflicting** Oct 2026 summary still claims 1,000 credits/month
  and a possible raise to 200 RPM via support. **Resolution: treat
  NVIDIA as ~40 RPM, no published TPM/TPD, credits status
  unresolved; the dashboard field is authoritative.** Sign-up needs
  phone SMS verification; trial terms reportedly limit use to
  internal testing/evaluation, not production — that alone
  disqualifies it as the sole production leg. Streaming: yes,
  OpenAI-compatible at `https://integrate.api.nvidia.com/v1/chat/completions`.
  On exhaustion: 429 — skip, don't retry in-request. Use the
  small/fast variants (`deepseek-v4.1-flash`, `glm-5.3-flash`),
  not always-thinking models, for latency-sensitive chat.
- **Google Gemini Flash / Flash-Lite (third, with a warning).**
  **Conflicting across sources — the console is authoritative;
  Google no longer publishes a central per-model table.** Ranges
  found: newest table — 3.x Flash 5 RPM / 250,000 TPM / 20 RPD,
  Flash-Lite 10 RPM / 250,000 TPM / 500 RPD; community tracking —
  ~10 RPM / ~1,500 RPD for 3.x Flash ("indicative, not
  guaranteed"); older generation — 2.5 Flash 10 RPM / 250 RPD,
  2.5 Flash-Lite 15 RPM / 1,000 RPD. **Do not hard-code any one
  Gemini row.** At build time, pick whichever Flash/Flash-Lite
  model the AI Studio rate-limit console actually shows with the
  highest RPD for this project, and code the model ID as config,
  not a constant. Streaming: native
  `models/{model}:streamGenerateContent` with `alt=sse`; each SSE
  frame is a full response, **no `[DONE]` terminator** — completion
  is signalled by `finishReason`. The cascade needs a Gemini
  adapter normalising to the OpenAI delta shape; do not feed raw
  Gemini SSE to the browser. On exhaustion: 429
  `RESOURCE_EXHAUSTED` (per-minute → immediate; per-day → blocked
  until midnight Pacific). No billing fallback on free tier.
- **Cerebras — EXCLUDE from the standing cascade.** Not a recurring
  free tier: $5 one-time credit, expires 30 days after grant,
  verified payment method required. Inside the trial: 5 RPM,
  30,000 uncached TPM, 90,000 total TPM, 1,000,000 tokens/day per
  model. Older "no card, ~30 RPM, 1M/day, no end date" sources are
  stale (pre-Oct 2026). Optional time-boxed bonus slot only, never
  a leg the "free forever" claim depends on.
- **Together AI — EXCLUDE.** No verified recurring free tier
  (minimum $5 credit purchase reported; $25/$5 signup credits are
  one-time, not recurring; serverless otherwise pay-per-token, no
  serverless SLA, 429/503 under load).
- **OpenRouter `:free` — LAST RESORT ONLY.** 20 RPM, **50 RPD**
  if lifetime purchases < $10; 1,000 RPD only once ≥$10 lifetime
  purchased (a real cost — breaks strict "free"). RPM never rises
  with purchase. Failed attempts count against the daily cap.
  Roster rotates (16–19 text models late Oct 2026; DeepSeek R1,
  Qwen3 Coder, Llama 3.3/4 gone) — pick the model ID from the live
  models page at deploy time, never hard-code. Streaming: yes, any
  model, OpenAI SSE shape, plus keep-alive comments. Critical
  gotcha (official streaming doc): once headers are sent (HTTP 200
  committed), mid-stream errors arrive as SSE data events — a 200
  carrying only an error event is a failure, not a success.
  Pre-commit errors are normal JSON (400/401/**402** insufficient
  credits/**429**/502/503). Note for the old app: its current
  OpenRouter `gpt-4o-mini` route is **paid, not `:free`** — it does
  not inherit these caps. Why last: 50 RPD is ~one busy hour; it
  is a breadth safety net, not volume.

**Capacity sketch (planning, not a promise):** Groq 200k TPD × 2
models = 400k tokens/day ≈ 250–400 short medical answers/day at
~1,000–1,500 tokens/call (prompt + answer). NVIDIA ~40 RPM is burst
headroom, not a daily budget. Gemini Flash-Lite is the only leg
whose daily cap is genuinely uncertain (20 vs 500 vs 1,000 vs 1,500
RPD) — size the app assuming the **lowest** (20 RPD for full Flash)
until the console says otherwise. OpenRouter adds only 50/day
free. **Shared-org quota warning: all caps are per org/project,
not per key, so one abusive user can drain the day for everyone —
a per-user guard is mandatory (§7.5).**

**"Free forever" claims that are actually trials (never count as
standing legs):** Cerebras ($5/30 days/card), Together (no verified
recurring free tier), Vapi/Retell (one-time credits), Sarvam
(₹100 credit), OpenRouter `:free` 1,000/day (requires ≥$10 lifetime
purchase).

### 7.3 Retry + circuit breaker (keep them separate)

Retries fix *transient* errors; a circuit breaker fixes
*persistent* ones. Retry only 429 (per-minute, not daily-quota)
and 5xx, with exponential backoff + jitter, honouring `Retry-After`
as the minimum wait, max 1 retry, and **never retry 400/401/402 or
daily-quota 429**. Circuit breaker: open after 3–5 consecutive
failures per provider, cool down ~60 s, then half-open with a
single probe; while open, skip that provider entirely (fail fast,
no timeout wait). Persist breaker state + quota ledger in Turso
(§5.2) — in-memory state does not survive across serverless
instances and will not work in production.

### 7.4 Caching (narrow, safe scope only)

Exact-match cache (hash of normalised prompt + model + system-prompt
version) in Turso with a short TTL (3600 s example), served before
any LLM call; semantic cache (embedding similarity, threshold
**>0.95**) only as a second layer. **Medical safety constraint:
cache ONLY non-personal, public content — drug info, FAQ-style
explanations, fixed triage templates. Never cache across users
anything containing a user's symptoms, history, or identifiers;
per-user repeats get a per-user key or no cache.** A semantic false
positive on a medical answer is worse than a cache miss.

### 7.5 Quota ledger + per-user guard + quota dashboard

Log `x-ratelimit-remaining-*` / `Retry-After` from every response
into the Turso `quota_ledger`; **skip a provider proactively when
its remaining budget is near zero** instead of spending a
user-visible timeout discovering it. Add a per-user/per-IP token
bucket in Turso so one user cannot drain the shared org day.
Surface a quota dashboard (§5.3) — this turns the free-tier
constraint into a visible engineering feature for the CV:
"multi-provider quota management".

### 7.6 Degraded answers (the "all providers down" rung)

Serve a **non-LLM answer, clearly labelled as such**: (a) the app's
own non-AI data (PubChem drug facts, molecule view), (b) a static,
clinician-reviewed general-information template (what the symptom
*can* mean in general, red-flag signs, "seek care promptly if…"),
(c) a Retry button. **Never serve a canned diagnosis, never
present the degraded text as AI-generated, and never invent a
"fallback model" answer.**

### 7.7 Frontend-error-proofing contract (enforced in ONE place)

Enforce in exactly one place (the Next.js route handler), so no
provider detail can leak through any other path:
1. **Server maps everything to 2–3 generic codes.** Every provider
   error — 429, 402, 500, timeout, mid-stream error event, Gemini
   `RESOURCE_EXHAUSTED` — becomes `AI_BUSY` ("AI is busy right now
   — here's general information, and you can retry") or
   `AI_UNAVAILABLE` (degraded answer served). The HTTP status to
   the browser is **200 with a degraded payload, or at most a
   generic 503 with the same generic body** — never the provider's
   status.
2. **Never forward:** provider name, model ID, status code, error
   body, token counts, `Retry-After` values, or phrases like "rate
   limit", "quota", "429", "RESOURCE_EXHAUSTED", "insufficient
   credits". Log all of those **server-side only** (provider +
   status + latency + cache hit/miss) for the quota ledger.
3. **Client renders only three states:** `thinking` (skeleton) →
   `answer` (streaming/typed text, possibly labelled "general
   information only" when degraded) → `retryable notice` (short
   human sentence + Retry button + link to non-AI content, e.g.
   drug search). There is **no fourth state** that prints an error
   object. Even a total failure renders state 3 with the degraded
   template — the user never sees a blank page, a stack trace, or
   a raw provider message.
4. **Client never retries blindly:** Retry re-sends the same prompt
   once through the server cascade (which already applies
   breaker/ledger logic); it does not loop. A second consecutive
   failure shows the degraded answer + "try again later" and stops.
5. **Timeouts the user can see:** if first token exceeds ~8 s, swap
   the skeleton text from "Thinking…" to "Still working — this can
   take a moment" (not an error); do not show a spinner forever —
   the 30 s server budget guarantees resolution (answer or degraded)
   inside that window.

## 8. Features — what is actually useful, and what is out

### 8.1 IN (each with a real free source or fully client-side method)

1. **Structured symptom triage (the interview core).** LLM returns
   validated JSON, not prose:
   `{symptoms[], duration, severity 1–10, red_flags[], urgency:
   self-care | see-doctor-soon | urgent | emergency, next_questions[],
   disclaimer}`. Rendered as a triage card with an action, never
   buried in a paragraph. State machine: collect → clarify →
   assess → escalate. On schema-validation failure, re-ask —
   never render prose as if it were structured.
2. **Red-flag guardrails, checked BEFORE the LLM, not by it.**
   Deterministic keyword/rule list: chest pain/pressure, breathing
   difficulty, stroke signs, suicidal ideation, severe bleeding,
   etc. On a hit, normal chat ends and the user sees emergency
   guidance (India: 112) and "go to ER now". When uncertain,
   escalate up, never down. Safety logic must never depend on the
   LLM being up. Every symptom answer carries a persistent,
   non-dismissible disclaimer: "This is general health information
   only, not a diagnosis. See a clinician." Language never claims
   certainty ("consistent with…", never "this is definitely…").
   A human-handoff button must be honest about availability — if
   nobody reviews after hours, say so plainly rather than implying
   a clinician was notified.
3. **Drug-interaction checker — narrowed, honestly-labelled form
   only.** The old free route is dead: NLM's RxNav Drug-Drug
   Interaction API was discontinued ~2 Jan 2024 (sources ONCHigh
   and DrugBank). DrugBank academic tier has **no interactions and
   no API access** (API/MCP/GraphQL are Commercial only) — do not
   claim "DrugBank-powered interactions"; at most link out to the
   public DrugBank website. What works free, in priority order:
   **(a) DDInter 2.0 dataset, self-hosted as a static lookup** —
   302,516 interaction records, 2,310 drugs, 8,398 mechanism
   descriptions and management recommendations, plus drug-food,
   drug-disease, and therapeutic-duplication records; "freely
   accessible" (paper: https://pmc.ncbi.nlm.nih.gov/articles/PMC11701621/).
   It is a **dataset, not a hosted API** — build and host the lookup
   yourself. Limits: literature cutoff May 2023, last update
   2024-05-14; new drugs/pairs after that will be missing. Licence
   reported as CC BY-NC-SA 4.0 by a secondary site — **unverified
   from DDInter's own terms; re-check before redistributing.**
   Ship a pruned, indexed subset (common drugs only) as static
   JSON/IndexedDB, not the full ~140 MB export; resolve names via
   RxNorm first. **(b) openFDA labels + adverse events — free, but
   NOT a pairwise checker**: no-key 240 req/min per IP and 1,000/day
   per IP; with a free key 240 req/min per key and 120,000/day per
   key (official page: https://open.fda.gov/apis/authentication/ —
   its wording is internally conflicting on whether a key is
   required; build for the no-key tier, ship with a free key).
   openFDA is FAERS adverse-event reports, not a curated interaction
   list — never present FAERS co-occurrence as proof of an
   interaction. Ship: for a single drug, its FDA label warnings /
   interactions section (`drug/label.json`) and reported adverse
   events (`drug/event.json`). **(c) Third-party wrappers —
   prototype only, never a dependency to bet the product on:**
   RxCheck (~175K pairs from DDInter + openFDA + ONC; free tier
   reported 100 queries/month from the author's own post only —
   unverified against its homepage) and MedData (free tier $0/mo,
   250 queries/month, 20 req/min, "evaluation and non-commercial
   use"). Single-vendor risk, demo budgets. **Safety framing
   (mandatory on every result):** "Information only, not medical
   advice. No record found ≠ safe to combine. Check with a doctor /
   pharmacist, especially for warfarin, lithium, anti-epileptics,
   immunosuppressants and other narrow-therapeutic-index drugs. If
   you already took a combination and feel unwell, seek urgent
   care." Show source, severity (only where the source actually
   gives it), and mechanism; never invent severity.
4. **Medicine reminders — best-effort only, labelled as such.**
   Notifications API permission is `granted` / `denied` / `default`
   (default behaves as denied); request on a user gesture; HTTPS
   only; persistent notifications via
   `ServiceWorkerRegistration.showNotification()`. Schedule storage
   in IndexedDB (localStorage ~5–10 MB/origin is too small; IndexedDB
   up to ~60% of disk in Chrome, 2 GB cap in Firefox per secondary
   summaries). **Critical correction: exact-time scheduling does
   NOT exist as a stable web API.** Notification Triggers: Chrome
   status says development "is no longer pursued", origin trials
   only in Chrome 80–83 and 86–88, behind a flag
   (https://chrome.jscn.org/docs/web-platform/notification-triggers/).
   Any claim that "Chrome 128+ made it stable" conflicts with the
   Chrome status page and must not be relied on. Periodic Background
   Sync: Chromium only, ≥12 hours, installed + engaged PWAs only;
   Safari/Firefox do not implement it; iOS has no background sync
   at all, and iOS push (16.4+, installed PWAs) needs a push server
   — out for a fully client-side design. Ship: in-tab timer =
   precise while the app is open; closed-browser = "check on next
   open, may be late". UI must say: "Reminders are best-effort and
   may be late or missed if the browser is closed — do not rely on
   this alone for time-critical medicines." Include a missed-dose
   list on open and a taken/missed log.
5. **Molecule comparison** — PubChem PUG-REST returns formula,
   weight, CanonicalSMILES, InChIKey, XLogP, HeavyAtomCount, etc.
   in one call. Rate limits reported by secondary sources only
   (5 req/sec, 400 req/min, no key) — implement throttling + caching
   regardless. Side-by-side table + shared/differing properties
   highlighted + 2D images. Frame it: "Similar structure ≠ same
   effect, dose, or safety."
6. **Brand ↔ generic equivalents — US-only, labelled as such.**
   RxNorm Prescribable API is alive (only its interaction endpoint
   died); "No license is needed to use the Prescribable RxNorm API"
   (https://rxnav.nlm.nih.gov/PrescribableAPIs.html). **India gap
   (verified):** US sources describe US products and US identifiers;
   they will not tell you what an Indian brand contains or its MRP.
   Indian-brand/price APIs found are commercial, not free.
7. **Saved articles with sources + health library / RAG.**
   Europe PMC: 40M+ papers, 8M+ full-text, "No API key needed" per
   secondary summary; search
   `https://www.ebi.ac.uk/europepmc/webservices/rest/search`,
   full-text XML per PMCID for open-access papers only. PubMed
   E-utilities: no key required; 3 req/sec without a key, 10 req/sec
   with a free NCBI key (secondary only, not verified against
   NCBI's own page). Ship: save PMID/PMCID/DOI + title + authors +
   journal + abstract + source link in the DB; show the citation on
   every saved item; fetch full text only for open-access records;
   never re-host paywalled text. MedlinePlus Connect: "a free
   service of NLM/NIH/HHS", "free and does not require
   registration", English and Spanish, returning links to
   patient-education information for diagnosis, medication, lab and
   procedure **codes** (https://medlineplus.gov/medlineplus-connect/).
   Hard limit (official technical page):
   **≤100 requests/minute per IP; over-limit requests are not
   serviced and service is not restored for 300 seconds**;
   NLM recommends caching 12–24 hours; one code per request.
   Licence caution: MedlinePlus drug information is AHFS Consumer
   Medication Information "licensed for use on MedlinePlus from
   ASHP" — do not scrape and republish full drug monographs;
   prefer linking and caching only link + topic metadata, and
   verify reuse rights before embedding text. RAG shape: index
   MedlinePlus XML topic files (downloadable), Europe PMC
   abstracts, and the app's own label data, at build time or
   client-side; every answer shows source links and a "general
   information, not advice for you" header.
8. **Lab-report text summariser — extractive only.**
   Tesseract.js: free, client-side OCR, no server processing, no
   per-page pricing, no API keys; first use downloads a ~15 MB
   language model (~8 MB compressed engine + one language pack),
   ~1–3 sec/page on a typical laptop; excellent on clean printed
   text at 200+ DPI, weak on handwriting and table layout.
   Privacy win: images never leave the device. Ship: OCR →
   user-editable extracted text → highlight test names + values +
   the report's own printed reference ranges → plain-language
   glossary ("what this test measures, in general") from
   MedlinePlus-linked topics. Flag "outside the printed reference
   range — discuss with your doctor", never "you have X".
   Hindi/Devanagari OCR quality was **not verified** — ship English
   printed reports first, label other languages untested.
9. **BMI / BMR calculators — fully client-side, with honest limits.**
   BMI = kg ÷ m² (imperial: lb × 703 ÷ in²); adult categories
   <18.5 / 18.5–24.9 / 25.0–29.9 / ≥30. BMR (Mifflin-St Jeor):
   men 10×kg + 6.25×cm − 5×age + 5; women same − 161; × activity
   factor (1.2 sedentary … 1.9 very active) for TDEE. Print with the
   result: BMI does not distinguish muscle from fat, ignores fat
   distribution, age, sex, ethnicity; athletes may read as
   overweight with low body fat; Asian populations show elevated
   risk at lower thresholds (overweight 23+, secondary sources);
   adult categories do NOT apply to ages 2–19 (percentiles instead);
   BMR is an estimate, typically within ~10% for most adults, worse
   for very muscular, very high-fat, over-65, or medically complex
   users. "Screening/estimate only, not a diagnosis and not a diet
   prescription. Do not eat below BMR for extended periods."
   (Category/accuracy figures are calculator-site summaries, not a
   CDC/WHO page fetched for this PRD — cite them as such.)
10. **FDA label explorer (single-drug deep dive)** — openFDA
    `drug/label.json`: indications, dosage & administration,
    warnings, adverse reactions, contraindications. Frame as "the
    official US label, not Indian prescribing information".
11. **Drug recall checker** — openFDA `drug/enforcement.json`:
    recalling firm, product description, classification (Class I =
    most serious), reason, report date. Note: no-match queries can
    return 404 rather than an empty list, and a recall may apply to
    specific lots only — tell users to match lot/expiry on their
    own package.
12. **Adverse-event explorer** — openFDA `drug/event.json` (FAERS):
    counts by reaction, age/sex breakdowns. Frame as "reports, not
    proof of causation".
13. **Personal medicine cabinet (fully client-side option)** —
    saved drugs, user-typed doses, start/stop dates, notes,
    taken/missed log, all in IndexedDB with JSON export/import and
    a print-friendly list to show a doctor; no server, no account,
    no cost for the offline mode. Warn that clearing site data
    deletes it unless exported. (Server-synced cabinet in §5.3 is
    the signed-in version; the client-side cabinet is the guest
    version. Both must exist, and the UI must say which one the
    user is looking at.)
14. **Offline-first drug sheets** — cache PubChem + label +
    MedlinePlus-link data for saved drugs in IndexedDB so the app
    works on a poor connection.
15. **Conversation memory** — conversations + rolling summaries (not
    full history) + a visible "what I remember about you" panel the
    user can delete. Age band, conditions, language preference only
    if the user explicitly gave them.
16. **Analytics (counts only)** — message counts, language used,
    urgency distribution, provider usage, quota use, red-flag
    triggers, rendered as a dashboard page. Never raw health text
    in analytics.

### 8.2 Multilingual — whole site, not just chat

- **Site UI:** Next.js `[locale]` routing with `next-intl`
  (open source, RSC-native, ICU plurals). Strings in
  `messages/{locale}.json` for `en`, `hi`, and an explicit `hi-Latn`
  "Hinglish" locale with its own file — do not hope the model
  code-switches reliably. Translate at **build time** with a free
  LLM and human-review once; runtime never calls a translation API
  per user. **Medical wording (red-flag text, urgency levels,
  disclaimers) must be human-reviewed in Hindi** — a mistranslated
  "go to ER now" is a safety defect, not a typo. Add a completeness
  test (every English key must exist in every locale) so a missing
  key cannot silently fall back to English. Language detection via
  middleware (`Accept-Language` + a visible language switcher).
- **Conversation:** carry a `locale` field through chat so the LLM,
  STT language code, and TTS voice switch together, and validate
  the output language on fallback hops (a fallback model must not
  silently answer in English to a Hindi user).
- **Dynamic content only:** IndicTrans2 (AI4Bharat, 1B params, all
  22 scheduled Indian languages) or NLLB-200 for translating RAG
  snippets and summaries — not every chat turn. Weights are free;
  inference is compute, not quota. Hugging Face free Spaces are
  too small for this in production (ZeroGPU ~5 min/day reported),
  so treat it as a demo path or self-host. Medical terminology
  consistency is not enforced by off-the-shelf IndicTrans2/NLLB —
  a glossary/constrained-decoding step is needed for drug and
  symptom terms.

### 8.3 RAG corpus (what the model may cite)

Build-time indexed corpus only: MedlinePlus XML topic files,
Europe PMC abstracts, openFDA label snippets as links/metadata
(not republished monographs, §8.1.7), and the app's own PubChem
data. Every answer shows its source links. Never let the model
answer medical questions from weights alone when a retrieved
source exists.

### 8.4 OUT (do not ship, and why)

| Feature | Why OUT |
|---|---|
| Live drug-interaction API from DrugBank | Academic tier: no interactions, no API; commercial API is paid |
| Live interaction API from RxNorm/NLM | Discontinued ~2 Jan 2024 |
| Indian doctor directory / booking | No free public India API; Practo/NMC are websites, not APIs |
| Exact-time medicine alarms when browser is closed | Notification Triggers never launched; Periodic Background Sync is Chromium-only, ≥12 h, PWA-only; iOS has no background sync |
| Pill identification from a photo | No free pill-image/imprint API verified (DailyMed's old v1 page is a "Previous API Versions" page — do not build on it without a live check) |
| Indian brand / MRP / price lookup | US sources do not cover Indian brands/MRP; Indian APIs found are commercial |
| Lab-report diagnosis or risk score | OCR weak on handwriting/tables, can misread digits; interpretation needs a clinician |
| Personalised dosing, diet prescriptions, "you have X" verdicts | No free source supports individual clinical decisions; information-only |
| Symptom-to-diagnosis engine | Triage stays "general information + red-flag + see a clinician", not a diagnosis |
| Doctor directory (US exception that does not solve this) | CMS NPPES NPI Registry API exists (https://npiregistry.cms.hhs.gov/api/, no key, 7M+ US records, max 200/request, skip cap 1,000) — but it is US-only. Ship instead a "Find care" page: triage topic → specialty in general terms, links to the official NMC register verification page and to Practo/Apollo search for the user's city, stating plainly the app does not verify, rank, or book doctors. Do not scrape Practo or fabricate an Indian directory. |

## 9. Routes, API surface, and performance budgets

### 9.1 Routes

```
Public:  /  /drugs  /drugs/[name]  /articles  /articles/[id]  /login  /signup  /about  /safety
Authed:  /dashboard  /chat  /chat/[id]  /library  /cabinet  /reminders  /triage  /settings
API:     /api/chat  /api/voice/transcribe  /api/voice/speak  /api/pubchem
         /api/molecule  /api/interactions  /api/triage  /api/articles
         /api/cabinet  /api/reminders  /api/export  /api/quota
```

Old routes `/demo-explanation`, `/drugs-simple`, `/tools` (as a
claims page) are deleted. A real `/tools` may return later as an
index of the shipped tools with live status — never as a list of
aspirations.

### 9.2 API rules (all routes)

- No API key, provider name, or model ID in any response body.
- Every route returns the §7.7 three-state contract for AI failures.
- Rate-limit per user/IP on every AI route (Turso token bucket).
- PubChem calls throttled (≤4/sec, cached 24h) regardless of what
  any secondary source claims its limit is.
- `maxDuration` set explicitly per route; the 30 s cascade budget
  (§7.1) is enforced server-side, not hoped for.

### 9.3 Performance budgets (measured in staging, enforced in CI where possible)

- Initial page load ships **0 MB of ML model weight**. Voice models
  load only after mic tap, behind a progress state, cached.
- Hero 3D: ≲100k triangles, one 1K texture, lazy, `ssr:false`,
  static fallback, paused off-screen (§2.4).
- LCP <2.5 s on a 4G throttled profile for home and drug detail;
  chat first paint must not wait for any model, auth SDK, or 3D.
- Every page must be usable with 3D disabled (no-WebGL fallback)
  and with `prefers-reduced-motion`.
- No page may ship a component library's entire icon set or an
  uncompressed GLB — the `vercel-optimize` skill gate (§12) checks
  bundle and function usage before ship.

## 10. Quality gates (no phase ships without these)

1. **Build + lint green** (`pnpm build`, `pnpm lint`), TypeScript
   strict, no `any` leaks in new AI/data code.
2. **Browser screenshots** (webapp-testing skill, §12): every
   changed page, desktop + mobile, light + dark, English + Hindi.
   A page that has only been read as code is not verified.
3. **Hinglish voice test** (§6.3): same 10 mixed sentences across
   STT + TTS, recorded pass/fail per sentence, before voice ships.
4. **Medical honesty audit:** grep for banned claims (diagnosis,
   "you have", personal dose, "AI doctor", protein folding, docking,
   "DrugBank-powered", "IBM RXN validated") — zero hits in UI copy
   and in AI system prompts, except in tests that assert they are
   absent.
5. **Security audit:** Cloudflare `security-audit-skill` (§12),
   six phases, in an OS-enforced sandbox for any executed code;
   findings `confirmed` / `needs_validation` / `rejected` — no
   `confirmed` finding ships unfixed. Particular attention:
   prompt injection via user text into system prompts, API keys in
   client bundles, user_id filter on every query (§4.2), and
   health-text handling on free-tier providers (§7, §5).
6. **Free-tier audit:** every provider's console checked at build
   time; model IDs, limits, and prices recorded in §13 with dates.
   Any limit that changed since this PRD stops the phase.
7. **Accessibility + i18n audit:** Vercel `web-design-guidelines`
   skill (focus states, forms, animation, typography, images, dark
   mode, `Intl.*`); keyboard-only pass through chat, dashboard,
   and auth; `next-intl` key-completeness test green.
8. **Data test:** sign up, create data, export it, delete the
   account, verify the data is gone (query the DB, not just the UI).

## 11. Build order (phases — one at a time, commit per phase)

| Phase | Scope | Acceptance criteria (all must pass) |
|---|---|---|
| 0 — Honesty + skeleton | New repo structure (Next.js 14, pnpm, Tailwind, shadcn/ui), design system (§2), logo + favicon (§2.5), delete old fake routes/pages, env + console verification of every provider in §7/§6 (record in §13), CI build+lint. | Build green; logo passes 16px tab test; no banned claim in copy; provider console snapshot logged. |
| 1 — Auth + DB + dashboard shell | Better Auth + Turso + R2 (§4, §5), middleware protection, dashboard shell with real empty states, export + delete-account flows, nightly SQLite export job. | Sign up (Google + email), sign in/out, protected-route redirect, export file contains the user's data, delete removes it (DB-verified). |
| 2 — Drug core (the honest product) | PubChem search + drug detail + molecule 2D/3D viewer + comparison + FDA label + recall + adverse events (§8.1.5, 8.1.10–12), with throttling + caching. | 10 named drugs load real data end-to-end; comparison table correct against PubChem; no placeholder numbers anywhere. |
| 3 — Chat + triage + RAG | Chat with cascade (§7), streaming typewriter (§7.1 Mode A), structured triage card + red-flag guardrails (§8.1.1–2), RAG corpus with citations (§8.3), conversation memory + dashboard history. | Triage JSON validates on 20 test conversations; red-flag test set escalates 100% (deterministic, before LLM); every medical answer shows a source or a degraded label; history persists across sessions. |
| 4 — Multilingual | next-intl `en`/`hi`/`hi-Latn`, build-time translation + human review of medical strings, locale-carrying chat, key-completeness test, Hinglish locale file. | Key-completeness green; Hindi red-flag/disclaimer strings human-reviewed (record reviewer + date in §13); chat answers in the user's locale across a fallback hop. |
| 5 — Voice | Push-to-talk (§6.2): Groq Whisper → LLM → Sarvam Bulbul, Kokoro/Web Speech fallback, transcript display, Hinglish test script (§6.3). | Hinglish test recorded; 0 MB model weight on initial load (measured); voice turn end-to-end on mobile + desktop; Sarvam-exhausted path shows the fallback, not an error. |
| 6 — Interactions, cabinet, reminders, articles | DDInter static lookup (§8.1.3), cabinet (server + guest IndexedDB), best-effort reminders (§8.1.4), saved articles (Europe PMC), lab OCR summariser (extractive only), BMI/BMR calculators, offline drug sheets. | Interaction lookup correct on a 50-pair test set vs the DDInter subset (with cutoff caveat shown); reminder best-effort warning visible; OCR summariser never outputs a diagnosis. |
| 7 — Polish + ship gates | Design audit (Hallmark/Impeccable), a11y + i18n audit, security audit (§10.5), free-tier audit (§10.6), performance budgets (§9.3), README + demo script (3-minute demo: search → molecule → triage → Hindi voice → dashboard). | All §10 gates green; demo script recorded end-to-end without a faked step. |

**STOP conditions (agent stops and reports, never works around):**
- A required free tier no longer exists, needs a card, or changed
  materially since this PRD.
- A licence (model, dataset, 3D asset) forbids the planned use.
- A medical claim cannot be sourced from the RAG corpus or a
  named free API — the agent drops the claim, not the sourcing rule.
- A security audit returns a `confirmed` finding the agent cannot
  fix without changing the architecture — it reports it, with the
  finding, instead of shipping around it.

## 12. Skills and resources (verified — no invented URLs)

### 12.1 Skills: the minimal handoff set

| Skill | URL | Install | Why here |
|---|---|---|---|
| Hallmark (design, anti-slop) | https://github.com/nutlope/hallmark | `npx skills add nutlope/hallmark -g` | Primary design authority for Claude/Cursor/Codex runs. 50 themes, browser lint at 8 widths, audit/redesign commands. MIT. Needs Node 18+; browser checks need puppeteer-core + Chrome. Does NOT name DeepSeek as a supported harness — treat as portable SKILL.md text for DeepSeek. |
| Impeccable (design, DeepSeek) | https://github.com/pbakaus/impeccable | `npx impeccable install` | Primary design authority for DeepSeek runs — explicit DeepSeek harness folder, 24 commands, 62 deterministic detector rules, audit P0–P3. Apache 2.0. Ships a self-contained engine binary. |
| Cloudflare security-audit-skill | https://github.com/cloudflare/security-audit-skill | `npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit` | Pre-ship security gate. Six phases, fresh verifier tries to disprove each finding, `findings.json` (confirmed/needs_validation/rejected). MIT. Needs an agent with parallel sub-agents + Node.js validators + OS-enforced sandbox for executed code; without the sandbox, leads stay `needs_validation`. |
| Anthropic skills (collection) | https://github.com/anthropics/skills | `/plugin marketplace add anthropics/skills` | Canonical Agent Skills format + source. Note on the page: "provided for demonstration and educational purposes only" — test before relying on them. |
| frontend-design (Anthropic) | https://github.com/anthropics/skills/tree/main/skills/frontend-design | via anthropics/skills | Alternative/complement to Hallmark: plan a distinctive direction before coding. Do NOT install alongside Hallmark + Impeccable (conflicting rules). |
| webapp-testing (Anthropic) | https://github.com/anthropics/skills/tree/main/skills/webapp-testing | via anthropics/skills | Browser screenshot + interaction verification loop — §10.2. |
| skill-creator (Anthropic) | https://github.com/anthropics/skills/tree/main/skills/skill-creator | via anthropics/skills | Freeze this project's recurring rules as a reusable skill — e.g. "medical honesty rules" (no diagnosis, canned-example ban, red-flag guardrails). |
| Vercel agent-skills (collection) | https://github.com/vercel-labs/agent-skills | `npx skills add vercel-labs/agent-skills` | Official Vercel skills, MIT. Sub-skills below are all listed on its verified README. |
| react-best-practices (Vercel) | https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices | via vercel-labs/agent-skills | Core Next.js code-quality skill: 40+ React/Next.js performance rules (waterfalls, bundle, server performance, data fetching, re-renders). |
| web-design-guidelines (Vercel) | https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines | via vercel-labs/agent-skills | Pre-ship a11y/i18n audit: 100+ rules (accessibility, focus, forms, animation, typography, images, dark mode, `Intl.*`). |
| vercel-optimize (Vercel) | via vercel-labs/agent-skills | via vercel-labs/agent-skills | Audits a deployed Vercel project for cost, performance, caching, function usage, billing — keeps the free-tier deployment inside limits. |
| deploy-to-vercel (Vercel) | via vercel-labs/agent-skills | via vercel-labs/agent-skills | Prefers git-push deploys, falls back to Vercel CLI. |
| composition-patterns (Vercel) | via vercel-labs/agent-skills | via vercel-labs/agent-skills | Compound components, state lifting, no boolean-prop sprawl — triage cards, molecule viewers, chat without prop soup. |
| writing-guidelines (Vercel) | via vercel-labs/agent-skills | via vercel-labs/agent-skills | Docs/prose audit — medical copy clarity, plain-language disclaimers. |
| shadcn skill | https://github.com/shadcn-ui/ui/tree/main/skills/shadcn | via shadcn CLI / agent context | Official shadcn skill for AI agents: project-aware rules for adding, composing, styling shadcn/ui components; fetch component docs before writing code. |
| shadcn/improve | https://github.com/shadcn/improve | `npx skills add shadcn/improve` | Audits a codebase and writes implementation plans for other agents to execute. "The plan is the product" — `/improve` → findings → self-contained `plans/*.md` with verification gates and STOP conditions. Ideal pattern: expensive model audits + plans once, cheaper DeepSeek executor runs the plans. MIT. |
| supabase/agent-skills — RLS patterns ONLY | https://github.com/supabase/agent-skills | `npx skills add supabase/agent-skills` (or `--skill supabase-postgres-best-practices`) | Use for Postgres/RLS **patterns** only (Security & RLS marked Critical; schema design for user health data). **Do NOT let this skill pull the build back onto Supabase as the backend** — the brief excludes Supabase for idling. Apply the patterns to Turso (app-level user filters, §4.2), or omit the skill. |
| taste-skill (Leonxlnx) | https://github.com/Leonxlnx/taste-skill | `npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"` | Art-direction skill; v2.1 adds a dedicated dashboard/app-screen route (quiet panels, aligned figures, colour on data) — the relevant part here, since this is an app, not a landing page. Needs Node 22+ and Chrome/Edge/Chromium; a build takes ~30–45 min and a few hundred thousand tokens — use sparingly, not per component. MIT. |
| Tailwind v4 docs (Lombiq, community) | https://github.com/Lombiq/Tailwind-Agent-Skills | see repo | Community Tailwind v4 docs skill (BSD-3-Clause, small repo, default branch `dev`). Does NOT bundle Tailwind docs (upstream licensing) — run its sync script after install and re-sync if the snapshot is older than a week. No official Tailwind Labs agent skill was verified — this is the Tailwind entry, or omit it and rely on shadcn + Vercel skills. |

**Not verified, therefore NOT in this PRD:** `nextlevelbuilder/ui-ux-pro-max-skill`,
`Leonxlnx/taste-skill-classics`, `Leonxlnx/imagegen-skills`, any
standalone official Tailwind skill, any standalone official Next.js-only
skill repo — all were mentioned in secondary articles but not directly
fetched. Fetch them before adding them. Every URL above was fetched
and returned a readable public page in the research for this PRD;
none 404'd.

### 12.2 Other resources (named, with the caveat that applies)

- **3D / assets:** Sketchfab model pages in §2.4; NIH 3D terms
  (https://3d.nih.gov/terms) and FAQs (https://3d.nih.gov/faqs);
  BlendSwap about (https://blendswap.com/about); Khronos glTF Sample
  Assets (https://github.com/KhronosGroup/glTF-Sample-Assets — CC0/CC BY
  per model, no biomedical content, pipeline validation only);
  Poly Haven licence (https://polyhaven.com/license — CC0, lighting/textures);
  Spline pricing (https://spline.design/pricing — free exports watermarked);
  Aceternity pricing (https://ui.aceternity.com/pricing — free tier
  100+ components); 21st.dev MCP (https://21st.dev/mcp — search free,
  free accounts install 2 components/day; per-component licences vary;
  not a free library in the shadcn sense).
- **Auth pricing (secondary unless noted):** Clerk's free tier change
  (10,000 → 50,000 MRU, 5 Feb 2026) via Clerk's own article as reported
  in Oct 2026 comparisons; Firebase pricing
  (https://firebase.google.com/pricing/) and Auth docs
  (https://firebase.google.com/docs/auth) for the Identity Platform
  3,000 DAU Spark cap.
- **Data:** DDInter 2.0 paper
  (https://pmc.ncbi.nlm.nih.gov/articles/PMC11701621/); openFDA
  authentication (https://open.fda.gov/apis/authentication/); RxNorm
  Prescribable APIs (https://rxnav.nlm.nih.gov/PrescribableAPIs.html);
  MedlinePlus Connect technical information
  (https://medlineplus.gov/medlineplus-connect/technical-information/);
  CMS NPPES NPI Registry (https://npiregistry.cms.hhs.gov/api/ — US only);
  Europe PMC search
  (https://www.ebi.ac.uk/europepmc/webservices/rest/search).
- **Voice:** OmniVoice repo (https://github.com/k2-fsa/OmniVoice),
  model (HF `k2-fsa/OmniVoice`), and hosted demo write-ups — see §6.3
  for why it is not the v1 voice; Sarvam docs pricing
  (https://docs.sarvam.ai/api/getting-started/pricing); OpenRouter
  streaming doc (https://openrouter.ai/docs/api_reference/streaming —
  post-commit errors are in-stream events on a 200).
- **Browser APIs:** Notification Triggers status
  (https://chrome.jscn.org/docs/web-platform/notification-triggers/ —
  development no longer pursued).
- **Prior audit (this project):** `~/workspace/research/medical-ai-platform-rework-plan.md`
  (code audit, 2026-10-31) — the old app's keep/delete list in §1.3
  comes from it; the agent must re-read it before Phase 0, not
  re-audit from scratch.

## 13. Decisions log (the agent MUST maintain this)

| Date | Decision | Evidence (live console / page / test) | Changed from PRD v1.0? |
|---|---|---|---|
| 2026-10-31 | **Phase 0 build state** | `pnpm build` exit 0 (Next 14.2.20, 9 static pages, 87.1 kB shared JS, 0 MB model weight on first load); `pnpm lint` exit 0 (no warnings). Banned-claim grep on `app/`: only required negations ("not a diagnosis") and care-escalation guidance; no diagnosis assertion. | — |
| 2026-10-31 | **LLM leg 1 — Groq (primary)** | **VERIFIED** live, `https://console.groq.com/docs/models` (HTTP 200). `openai/gpt-oss-20b` + `openai/gpt-oss-120b` + `qwen/qwen3.8-27b` all present; dev-plan table 250K TPM / 1K RPM per model. **Llama 3.1 8B + Llama 3.3 70B are now "Enterprise / ContactSales"** — confirms PRD §7.2: do not build on Llama IDs. Whisper `whisper-large-v3` + `whisper-large-v3-turbo` live (100 MB file cap) → supports §6.2 STT. Daily/org request cap still to be read from the console dashboard (needs login). | No change to PRD model choice; Llama exclusion confirmed. |
| 2026-10-31 | **LLM leg 5 — OpenRouter `:free` (last resort)** | **PARTIAL / CAVEAT** — `https://openrouter.ai/models` is JS-rendered; scrape returned 8 free IDs, mostly embed/rerank/voice (nemotron-3.5-embed, xingchen-agi/xing4.0-29b-a4b, recursive/flint-v1.0, heygen voice, respan/span-01-lite, nemotron-3.5-super-vl) — **no gpt-oss text model exposed in the scrape**. Roster rotates; pick the live text model at deploy (Phase 3). | Roster rotates; select at deploy. |
| 2026-10-31 | LLM leg 2–4 — NVIDIA / Gemini / Sarvam / Turso / R2 / Vercel free tiers | **UNVERIFIED here** — console + pricing pages require the human's login or are JS-gated. Agent's live fetch timed out. Must be read from each console dashboard before Phase 1 (DB/auth) and Phase 3 (cascade) ship. | Pending human console login. |
| 2026-10-31 | Auth / DB provider + free limit | **UNVERIFIED** — no console access. PRD still names Better Auth + Turso + R2 (§4/§5). Verify Turso free plan + no-idle behaviour in the Turso dashboard before Phase 1. | Pending human console login. |
| 2026-10-31 | 3D hero asset + licence | **UNVERIFIED** — Phase 2/7 item. PRD §2.4 primary is procedural ball-and-stick from PubChem (zero licence risk). Sketchfab CC BY candidates listed; re-check each model's licence at download. | — |
| 2026-10-31 | Hindi medical strings reviewer | **UNVERIFIED** — required before Phase 4 ships. Needs a named human + date. Open question §15.3. | Pending human. |
| 2026-10-31 | Hinglish test result (10 sentences) | **UNVERIFIED** — Phase 5 gate. | Pending Phase 5. |
| 2026-10-31 | Security audit outcome | **UNVERIFIED** — Phase 7 gate (Cloudflare security-audit-skill installed). | Pending Phase 7. |
| 2026-10-31 | Favicon 16px tab test | `/icon.svg` serves HTTP 200 (348 B). Browser screenshot captured but **cannot be visually confirmed by this model (DeepSeek-V4-Flash has no vision)** — human must eyeball the 16px render before logo is accepted. | Needs human visual check. |

*Empty rows are intentional. A PRD whose decisions log is still empty
at ship time has not done the console verification in §10.6.*

## 14. Interview / CV framing (honest lines — put these in the README)

- DO say: "General health-information assistant with structured triage
  routing, deterministic red-flag escalation, RAG grounding over a
  sourced corpus, on-device-friendly push-to-talk voice in Hindi /
  Hinglish / English, and a multi-provider LLM fallback with quota
  management — all on free tiers."
- DO demo (3 minutes): search a drug → molecule view → triage card →
  Hindi voice turn → dashboard history. Every step real, no faked step.
- DO NOT say: diagnosis, prescription, protein folding, docking,
  "DeepSeek-powered", "IBM RXN validated", "multi-LLM ensemble",
  "DrugBank-powered interactions", "human-perfect voice", or
  "unlimited free". Each is one question away from collapsing.
- Strongest honest sentence: "I rebuilt a v0 demo into a system with
  a safety layer that does not depend on the LLM, a fallback chain
  that degrades instead of hallucinating, and voice that ships zero
  model weight on first load so health data and page speed both
  survive contact with a real phone."

## 15. Open questions for the human (do not let the agent guess these)

1. Is Better Auth + Turso accepted, or do you want the Clerk Hobby
   fallback as primary (§4)? The code must know before Phase 1.
2. Procedural molecule hero (§2.4 primary) or a named Sketchfab CC BY
   model — which one do you want to see first?
3. Who human-reviews the Hindi medical strings (§8.2)? A name + date
   is required before Phase 4 ships.
4. Is the Telegram backup/export channel (§5.5) wanted in v1, or
   deferred? It is optional and must never hold triage/health data
   as a system of record.
5. Commercial intent: Vercel free tier is personal/non-commercial.
   If this ever monetises, Pro is required — confirm the project
   stays non-commercial for v1.

---

*End of PRD v1.0. The agent's first action on receiving this file is
Phase 0: verify every provider console, fill in §13, and report any
conflict before writing product code.*
