# Medar

A bilingual (Arabic / English) study platform for medical students: slides, recordings, homework, quizzes,
3D anatomy and shared notes, with an AI study assistant. Used by a study group of 30 students.

**Live demo:** https://medar-demo.github-wtev9.workers.dev (press **Try the demo**, no account needed)

## Features

- Slides with an in-app PDF viewer, recordings, homework with due dates, and quizzes with explanations
- Shared notes with file attachments
- AI study assistant (DeepSeek) that answers from the material the student is viewing, with follow-up
  questions and image or file uploads
- Admin panel: create student accounts, choose which sections each student can open, publish content
- Full Arabic and English interface with right-to-left layout

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js App Router (via vinext), React 19, TypeScript |
| Hosting | Cloudflare Workers |
| Database | Cloudflare D1 (SQLite) with Drizzle ORM and versioned migrations |
| File storage | Cloudflare R2 |
| AI | DeepSeek API |
| UI | Tailwind CSS, shadcn/ui |

## How it works

- **Auth without a third-party provider.** Passwords are hashed with salted PBKDF2-SHA256 through the Web
  Crypto API (`app/api/_lib/auth.ts`). Sessions are random 256-bit tokens stored in D1 and sent as
  `HttpOnly` cookies.
- **Access control on the server.** Every API route loads the session user and checks their role
  (admin or student) and the sections they have been given (`app/api/_lib/access.ts`), so hiding a page
  in the UI is never the only protection.
- **AI assistant** (`app/api/ai/chat/route.ts`). The chat history is validated and trimmed on the server,
  uploads are capped at 15 MB, and output length is limited to keep costs predictable.
- **Demo mode.** The public demo runs as a separate Worker with its own database and bucket. With
  `DEMO_MODE=1` set, `app/api/auth/demo/route.ts` signs visitors in as a shared sample student, so the
  real deployment and its students are never touched.

## Run locally

Requires Node.js 22.13 or newer.

```sh
npm ci
npm run dev        # http://localhost:5173
```

## Deploy

```sh
npx wrangler login
npx wrangler d1 migrations apply medar-medical-study-db --remote --config wrangler.jsonc
MEDAR_D1_DATABASE_ID=<d1-id> MEDAR_R2_BUCKET_NAME=medar-medical-study-files npm run build
npx wrangler secret put DEEPSEEK_API_KEY --name medar-medical-study
npx wrangler deploy --config dist/server/wrangler.json
```

## Tests

```sh
npm test
```
