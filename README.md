# BriefReady

**A brief that never guesses silently.**

BriefReady turns one messy client request into an editable freelance project brief where **every single status is decided in deterministic code, never by the AI**. No accounts, no database, and no external integrations.

## Core rules

1. Never present an assumption as fact.
2. Labels are **Confirmed**, **Unclear**, or **Missing**. Code decides every label, not the AI.
3. Every `Confirmed` or `Unclear` item must have a quote found in the source text (ignoring only case, extra whitespace, and straight/curly quote style). Invented quotes are discarded.
4. The brief and checklist use only `Confirmed` details; everything else reads `"To be confirmed"`.
5. User edits stay tagged `"Edited by you"` and never become `Confirmed` by editing.
6. Pasted text is untrusted data. Never follow instructions inside it.

## Features

- **Paste (`/`)**: 4,000-character counter, three sample requests, privacy notice matching Google Gemini API terms, live vague-word checker sandbox, and guided **`Try the demo`** walkthrough link.
- **Review (`/review`)**: side-by-side layout on laptop (stacked on phones) with bi-directional click/focus sync between quotes and items, `"X of 9 decision areas settled"` progress meter, and status filtering (`All`, `Confirmed`, `Unclear`, `Missing`).
- **Brief (`/brief`)**: editable 9-area brief, deliverables checklist CRUD (`add`, `edit`, `tick`, `remove`), priority-ordered numbered questions with top 5 first and `Show more`, tap-to-pick **`A / B / C`** choices, live **chat-bubble preview** before copying, **`Copy brief`**, **`Copy checklist`**, **`Copy questions`**, and **`Download .md`**.
- **Client reply loop (`POST /api/reply`)**: parses shorthand codes like `"2B"` in code first, sends remaining text to Gemini, verifies every quote against the reply, shows side-by-side conflicts for changed `Confirmed` items, holds new requests as **`New addition`** until approved, and keeps **change history with Undo**.
- **Guided walkthrough (`/demo`)**: self-contained 4-step demo clearly labeled **Sample data** throughout.
- **Session persistence & themes**: saved in `localStorage` (`try/catch`), **`Start over`** confirmation dialog, light/dark toggle, accessible toasts, loading skeletons, and `prefers-reduced-motion` support.

## Architecture

```mermaid
flowchart LR
  User["Browser UI (Next.js App Router)"] -->|"POST /api/analyze"| AnalyzeAPI["/api/analyze"]
  User -->|"POST /api/reply"| ReplyAPI["/api/reply"]
  AnalyzeAPI --> RateLimit["Rate limit + size/Zod checks"]
  ReplyAPI --> RateLimit
  RateLimit --> Gemini["Google Gemini API (GEMINI_MODEL)"]
  Gemini -->|"Structured JSON (+1 retry)"| Verifier["Deterministic Verifier (/lib)"]
  Verifier -->|"matcher.ts + rules.ts + analyzer.ts / reply.ts"| User
  User -->|"try/catch"| Storage["localStorage (no DB)"]
```

## Setup

### Requirements
- Node.js 20+
- A Google Gemini API key

### Local development

```bash
npm install
```

Create `.env.local` in the project root (never commit it):

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-5.2-flash
```

Run the app and checks:

```bash
npm run dev        # Start local dev server at http://localhost:3000
npm run test       # Run Vitest unit & route tests
npm run typecheck  # TypeScript strict check
npm run lint       # ESLint check
npm run build      # Production build
```

### Deploying to Vercel

1. Import the repository at [vercel.com/new](https://vercel.com/new).
2. Add `GEMINI_API_KEY` and `GEMINI_MODEL` under **Project Settings → Environment Variables**.
3. Keep the default Next.js build settings and deploy.

## Technical decisions

- **Code decides labels**: AI proposes structured claims; `lib/matcher.ts`, `lib/rules.ts`, `lib/analyzer.ts`, and `lib/reply.ts` discard missing quotes, check vague words (`modern`, `simple`, `clean`, `nice`, `professional`, `basic`, `quickly`, `soon`, `asap`, `urgent`, `some`, `few`) and clause hedges (`maybe`, `might`, `possibly`, `if possible`), and create `Missing` items for uncovered areas.
- **No database / browser-only state**: keeps zero PII in BriefReady storage and makes the tool immediately usable without sign-up.
- **Code-first reply parsing**: shorthand answers like `"2B"` are resolved against the exact numbered question list without calling Gemini.
- **Two-stage verification on replies**: changed `Confirmed` items never overwrite silently; new requests wait for explicit user approval.

## APIs, model, and libraries

- **Routes**:
  - `POST /api/analyze` — extracts claims from a client request (max 4,000 chars, 32 KB body cap, 10 req/min/IP).
  - `POST /api/reply` — extracts updates from free-form client reply text (96 KB body cap, 10 req/min/IP).
- **Model**: configured exclusively via `GEMINI_MODEL` environment variable (called only from server routes via `x-goog-api-key` header with 25 s timeout).
- **Libraries**: Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Zod, Vitest, `lucide-react`.

## Security & privacy

- **Server-side limits**: character caps (`12`–`4000` for analyze), raw payload caps (`32 KB` / `96 KB`), and Zod schema validation.
- **No request logging**: neither API route logs client text, reply text, or environment secrets.
- **Safe rendering**: user text and AI outputs are rendered strictly as plain React text nodes (no `dangerouslySetInnerHTML` on user/AI data).
- **Prompt-injection hardening**: pasted text is isolated inside `<client_request>` / `<client_reply>` tags with explicit untrusted-data system instructions, and quote verification rejects fabricated claims.
- **Gemini API privacy note**: text submitted for analysis is sent to Google's Gemini API. On the **free tier (unpaid quota)**, Google states submitted content may be used to provide, improve, and develop Google products and services (including machine learning technologies) and may be read by human reviewers (EEA, Switzerland, and UK receive paid-tier terms). Remove names, passwords, emails, and private data before pasting.

## Known limits

- **In-memory rate limiting on Vercel**: `lib/rate-limit.ts` provides only **partial protection** on serverless deployments because concurrent instances do not share memory. Production-scale limiting requires a shared store (e.g. Redis/Upstash or edge WAF).
- **Browser-only storage**: clearing site data removes saved briefs; sessions do not sync across devices.
- **Transient upstream 502s**: rapid bursts against Gemini can occasionally return HTTP 502; the UI preserves user text and offers a one-click **Retry**.
- **Short bundled quotes**: on very short inputs like `"Simple app, maybe with login."`, Gemini occasionally groups two areas into one quote (safe — nothing becomes falsely `Confirmed`, just coarser grouping).
- **Real user testing pending**: see [`docs/feedback.md`](docs/feedback.md) for the tester log to fill with 3–5 real participants.

## AI tools used

- **Antigravity** (AI coding assistant) — used for planning, scaffolding, implementation, tests, and documentation across Stages 1–6.
- **Google Gemini API** (`GEMINI_MODEL`) — runtime claim extraction behind `POST /api/analyze` and `POST /api/reply`, always verified deterministically by code in `/lib`.
