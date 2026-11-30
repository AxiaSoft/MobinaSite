# Orbit — student learning workspace

Orbit is a full-stack learning workspace built from the attached brief. The interface includes a responsive dark/light dashboard, courses and lessons, a searchable material library, notes and summaries, a tutor, practice assessments, an editable planner, spaced-review flashcards, analytics, onboarding, and account settings.

**Status:** a working, production-oriented foundation, **not a fully hardened production deployment**. The preview starts in an isolated, clearly labeled sample workspace. AI operations are deliberately unavailable until a server-side provider key is configured; there are no hardcoded simulated AI answers in the application.

## Run locally

Requirements: Node.js 20.19 or newer and npm. The database uses SQLite and a persistent directory on the server.

```bash
npm ci
cp .env.example .env
# Edit .env and set OPENAI_API_KEY if you want AI features.
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` to the Express server on port 3001. The backend binds to `0.0.0.0`, and browser requests use relative URLs. For a single production-style process:

```bash
npm run build
npm start
# Browse http://localhost:3001
```

Set `PORT` and `DATA_DIR` in `.env` or the environment if needed; the development proxy reads the same `PORT` when it starts. Mount `DATA_DIR` on a **durable, private volume** and back it up: it contains `orbit.sqlite`, SQLite WAL files, and private uploads. SQLite supports multiple users on one server but is not a distributed database or automatically synchronized across deployments. Do not put that directory behind a public static file server or commit it to source control.

## Deploy from GitHub

The GitHub Pages site at [axiasoft.github.io/MobinaSite](https://axiasoft.github.io/MobinaSite/) publishes a responsive, read-only sample preview from the Vite production build. For the one-time setup, open the repository’s **Settings → Pages** and set **Source** to **GitHub Actions**; then the Pages workflow builds with the correct `/MobinaSite/` asset base and deploys `dist` on pushes to `main`. GitHub Pages cannot run this app's Express API, SQLite database, private uploads, accounts, AI, or saved changes, so the Pages preview uses sample data and clearly identifies those limits.

[Create a full-stack Render deployment from this GitHub repository](https://render.com/deploy?repo=https://github.com/AxiaSoft/MobinaSite) for the fully working app. The included `render.yaml` builds the Vite client, runs the Express server in production, checks `/api/health`, and mounts a persistent disk at `/var/data` for the database and uploads. It selects the Frankfurt region and the `starter` service plan; review the hosting and persistent-disk charges before confirming.

After the first deployment, Render provides the public app URL. The service can then auto-deploy updates from the connected GitHub branch. AI is optional: add `OPENAI_API_KEY` in the Render service's environment settings if needed. Never put provider secrets in GitHub Pages variables or a `VITE_` variable.

A GitHub Actions workflow runs the backend tests, production build, Chromium desktop/mobile smoke tests, production edge cases, and embedded-browser checks on pushes and pull requests.

## AI setup

Copy `.env.example` to `.env` and set:

- `OPENAI_API_KEY`: server-only API key for an OpenAI-compatible chat-completions provider.
- `OPENAI_MODEL`: defaults to `gpt-4o-mini`.
- `OPENAI_BASE_URL`: optional; defaults to `https://api.openai.com/v1`. A compatible provider must support `/chat/completions` and JSON-object response mode for structured tools.

Restart the server after changing environment variables. Never use a `VITE_` variable for secrets or put a key into browser storage. The UI shows whether a key is configured; it does not expose the key. The key was not supplied for this preview, so **a live AI provider has not been exercised here**. Integration tests use a local mock provider to verify the real server-side request and error-handling paths.

AI calls have a 60-second timeout, per-user request limits, structured validation for questions, cards and plans, and token usage records. This implementation does not enforce a monetary budget or automatically retry failed provider calls. A provider error is shown instead of a fabricated result. Generated material may be inaccurate; check it against the source.

## Sample data and accounts

The first visit creates a random, cookie-scoped demo account with labeled sample courses, notes, study sessions, a deck, and a practice set. The dashboard metrics are computed from those stored **sample records**, not live student performance. Create an account to start empty, or explicitly choose to keep the sample records; retained sample data remains labeled. Anonymous demo workspaces are tied to the browser cookie and expire after 30 days; abandoned demo records are cleaned up after their sessions expire.

Registered users can sign in, sign out, complete or skip onboarding, and return to their server-backed records on another device using the same deployment. Passwords are bcrypt-hashed; sessions are random, hashed at rest, HttpOnly and normally SameSite=Lax, with Secure cookies when the request is HTTPS. An HTTPS cross-site preview also receives a separate SameSite=None, Secure, partitioned cookie. If cookies are blocked completely, the app falls back to a random, 12-hour bearer session token scoped to the current tab and sent only to this server in the `X-Orbit-Session` request header (some preview proxies strip the standard `Authorization` header). It is stored in sessionStorage when allowed, or held only in memory otherwise. Unlike HttpOnly cookies, this fallback token is accessible to JavaScript, so it has a greater XSS exposure; use HTTPS, avoid shared devices, and add a strict CSP and security review before public deployment. A memory-only session disappears on reload; sign in again to recover registered data. Anonymous sample workspaces may not carry across tabs or embedding contexts. Password recovery and email verification are **not** configured: they require a trusted email delivery service. Subscription/billing functionality is also not implemented.

## What works

- **Courses and lessons:** create, edit, archive or delete courses; create, reorder, open and complete lessons. Deleting a course deletes its lessons but leaves linked materials and other resources unassigned.
- **Materials:** upload searchable PDF, DOCX, PPTX or UTF-8 TXT (10 MB maximum), or paste text. File signatures and Office archive structure are checked. Originals are private and downloads require ownership. Preview extracted text, rename, reassign, delete and launch AI actions.
- **AI tutor:** server-side provider integration, conversation history, modes, explanation levels, saved source selection, regeneration, copy, Markdown, math and code formatting. A document excerpt and relevant conversation history are sent only when the user requests a response.
- **Summaries:** generate from a material when AI is configured; write, edit, save, copy or export notes; turn saved content into questions or cards. Generated summaries are labeled.
- **Practice:** generate multiple-choice, true/false, short-answer, fill-in-the-blank, matching or essay questions with AI; create multiple-choice sets manually; preview without revealing answers, take, auto-save, resume, submit, score, review and retake. Optional timers start only when practice starts, continue across refresh and exit, and use the server deadline. Answers save as you work; when time expires, the last answers received and saved by the server are scored. If the assessment is still open it submits automatically; an expired assessment left closed is submitted when reopened. A last-second change can be missed on a slow or interrupted connection, so watch the save indicator. Late writes and duplicate submissions from an older attempt are rejected. Short answers use exact normalized text matching; essays are displayed with a marking guide and are **not automatically graded**. This is practice, not formal grading or proctoring.
- **Flashcards:** create decks and cards manually or generate decks with AI; flip, bookmark, edit, shuffle and review cards. Review ratings persist and determine the next interval (a simple spaced-repetition rule).
- **Planner and analytics:** add, edit, move, complete and delete sessions, reject overlaps, add exam dates and view day/week/subject/timeline schedules. AI-generated plans are checked for basic duration, daily-limit and overlap constraints and require review/confirmation. Dashboard points, streaks, study time, charts, course progress and quiz attempts come from stored records; week/month filters use the last 7/30 days. In-app reminders are derived from stored upcoming items. Session and exam times are stored as local wall-clock entries; changing time zones does not automatically shift them or synchronize an external calendar. Dashboard aggregation currently considers up to 5,000 recent activity records.
- **Global search:** searches user-owned course names/descriptions, material and summary text, flashcard contents, conversation text and quiz titles.

## Requested scope not yet implemented

This build prioritizes the integrated core rather than every feature in the brief:

- Image uploads and OCR, native visual document previews, and document folders are not implemented. Organize files by course; the preview shows extracted text.
- Summary passage highlighting and a dedicated select-text-to-explain action are not implemented. Questions and flashcards can be generated from an entire saved summary instead.
- Manual assessment creation currently supports multiple choice only; the other question formats require AI generation. Per-topic score breakdowns and automatically recommended review materials are not implemented.
- The planner accepts courses, an initial time, daily limit, date range, existing study sessions and exam dates. It does not yet model individual available weekdays, external calendars, difficulty/confidence, custom breaks or automated missed-session rescheduling and adaptive re-planning.
- Analytics cover the stored metrics visible in the app, but not quiz-score trend charts, flashcard performance breakdowns, topic strengths/weaknesses or AI-generated insights. Reminders are in-app for upcoming sessions and exams only.
- Password recovery, email verification, browser push/email notifications and billing require integrations that are not configured here. There is no account-deletion or data-export workflow in the UI.

## Document and AI limits

Extraction is synchronous in this build. PDF extraction reads at most 100 pages, PPTX at most 100 slides, and stored extracted text is capped at 500,000 characters; partially extracted files are labeled. An Office archive is rejected if its declared expanded size exceeds 40 MB or it has more than 3,000 entries. Scanned pages and images require OCR, which is not configured. PDF page and PPTX slide labels are included when available; DOCX has no reliable page references. Original files remain available for authorized download.

To limit data transfer, the tutor uses up to roughly 16,000 characters of retrieved source excerpts, question/card generation up to 20,000, and summarization up to 22,000. Retrieval is a simple keyword-based approach rather than a vector index. Long or partially extracted documents may yield incomplete results. Uploaded content is treated as untrusted input in the system prompt, but prompt-injection defenses are not a guarantee. Each AI request sends the necessary excerpt to the configured external provider; review that provider's privacy and retention policies before uploading sensitive information.

## Security and deployment notes

- Every API resource operation checks the authenticated owner. SQL uses parameterized queries; uploads are private; password/authentication and AI endpoints have rate limits; state-changing requests check `Origin` and session cookies use SameSite.
- The application logs minimal error information and stores AI token counts, not provider keys. No secrets are committed. React escapes displayed text and Markdown raw HTML is not enabled.
- The development server is intended only for development. Rate limits are in-memory and are not shared between instances. The parser/AI jobs run in the web process rather than a background worker; large-scale deployments need worker isolation, resource quotas, durable queues, monitoring, backups, and further adversarial testing.
- Terminate TLS at a trusted reverse proxy, configure the proxy and `trust proxy` correctly, use secure cookies, restrict direct backend access, add a suitable Content Security Policy and `frame-ancestors` policy at the proxy, and run an independent security review before public deployment. Frame restrictions are not set in this build so the Arena cross-origin preview can embed it.
- In-app reminders are implemented; background/browser push notifications and email delivery are not. There are no AI learning-insight predictions, formal proctoring, cloud object storage, or automatic distributed synchronization.

## Tests

```bash
npm test                     # self-contained backend/security/document tests; mock AI provider
npm run dev                  # in another terminal, for browser tests
npx playwright install chromium
npm run test:ui              # desktop workflows and mobile navigation/overflow
npm run build
npm run test:edge            # isolated production-server keyboard, timer, retake and mobile quiz tests
npm run test:embed           # HTTPS cross-site preview/cookie tests (requires openssl)
npm audit
```

Backend tests cover account isolation, cross-origin checks, course/lesson/session persistence, overlap handling, real PDF/DOCX/PPTX text extraction, AI provider success/error paths with a local test double, hidden quiz answers, timed and matching assessments, flashcard scheduling and sign-out. Browser smoke tests cover key desktop workflows, keyboard controls, timed autosave and retakes, mobile matching and preview, cross-site embedded authentication with cookies, blocked-cookie/storage fallbacks and Android Chrome emulation, and all mobile navigation views. They are useful checks, not a substitute for production-scale accessibility, penetration, concurrency, or live-provider testing.

No reference image accompanied the brief; the visual design follows its written dark charcoal and violet direction. The decorative hero illustration is an AI-generated asset made for this application.
