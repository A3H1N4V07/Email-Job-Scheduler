# ONB Mail Scheduler

A small email scheduling service + dashboard. You upload a list of leads, pick a start time, a delay
between emails and an hourly limit, and the backend sends the emails at the right time through
Ethereal (fake SMTP) — using **BullMQ delayed jobs on Redis**, no cron.

```
frontend/   React + Vite + TypeScript + Tailwind (dashboard)
backend/    Express + TypeScript + Prisma (Postgres) + BullMQ (Redis) + Elasticsearch
design/     Figma screenshots the UI is based on
docker-compose.yml   Postgres, Redis, Elasticsearch
```

---

## 1. Running it

### Prerequisites
- Node.js 20+
- Docker Desktop (for Postgres, Redis and Elasticsearch)

### Start the infrastructure
```bash
docker compose up -d
```
| Service       | Port (host) |
|---------------|-------------|
| Postgres 16   | 5433        |
| Redis 7 (AOF) | 6379        |
| Elasticsearch | 9200        |

### Backend
```bash
cd backend
npm install
cp .env.example .env            # Windows PowerShell: copy .env.example .env  — then fill it in (section 2)
npm run create-senders -- 3     # creates 3 Ethereal accounts, paste the printed line into .env
npx prisma migrate dev          # creates the tables
```
The API and the worker are **two separate processes** (like in production). Run each in its own terminal:
```bash
npm run dev       # Express API on http://localhost:4000
npm run worker    # BullMQ worker that sends the emails
```
Live queue dashboard (Bull Board): **http://localhost:4000/admin/queues**

### Frontend
```bash
cd frontend
npm install
npm run dev       # http://localhost:5173
```
The backend (API + worker) must be running. Vite proxies `/api/*` to the backend, so the browser only ever talks to `localhost:5173`
(the login cookie lives there).

---

## 2. Environment variables & third-party setup

All variables live in `backend/.env` (copy of [`backend/.env.example`](backend/.env.example)).
Nothing is hard-coded — limits, delays and concurrency all come from here.

| Variable | Meaning | Example / default |
|---|---|---|
| `PORT` | API port | `4000` |
| `FRONTEND_URL` | Where to redirect after Google / Slack login | `http://localhost:5173` |
| `JWT_SECRET` | Signs the login cookie and the Slack OAuth state | any long random string |
| `DATABASE_URL` | Postgres (matches docker-compose) | `postgresql://mailer:mailer@localhost:5433/mailer` |
| `REDIS_URL` | Redis for BullMQ + rate counters | `redis://localhost:6379` |
| `ELASTICSEARCH_URL` | Search index | `http://localhost:9200` |
| `WORKER_CONCURRENCY` | How many jobs one worker runs in parallel | `5` |
| `MIN_DELAY_BETWEEN_SENDS_MS` | Minimum gap between two sends | **`2000`** (2 s) |
| `MAX_EMAILS_PER_HOUR_PER_SENDER` | Default hourly limit per sender (the compose form can override it per batch) | `50` |
| `ETHEREAL_SENDERS` | The sender accounts, `user1:pass1,user2:pass2` | from `npm run create-senders` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth app | see below |
| `GOOGLE_REDIRECT_URI` | Google callback (through the Vite proxy) | `http://localhost:5173/api/auth/google/callback` |
| `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` | Slack app | see below |
| `SLACK_REDIRECT_URI` | Slack callback (HTTPS tunnel to the API) | `https://<your-domain>.ngrok-free.dev/api/slack/callback` |

### Ethereal Email
Ethereal is a fake SMTP service: it accepts emails like a real server but never delivers them, so you can
test safely. `npm run create-senders -- 3` calls `nodemailer.createTestAccount()` three times and prints an
`ETHEREAL_SENDERS=...` line. Paste it into `.env` and restart the API and worker.
(You can also create accounts by hand at https://ethereal.email → *Create Ethereal Account*.) To see the emails, log in at
https://ethereal.email/login with one of those accounts, or click **"View on Ethereal"** on a sent email
in the dashboard.

### Google OAuth (login)
1. Google Cloud Console → create a project.
2. APIs & Services → *OAuth consent screen* → External → add your Gmail under **Test users**.
3. APIs & Services → Credentials → *Create OAuth client ID* → Web application:
   - Authorized JavaScript origin: `http://localhost:5173`
   - Authorized redirect URI: `http://localhost:5173/api/auth/google/callback`
4. Put the client id / secret into `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.

### Slack (rate-limit notifications)
Slack only accepts **HTTPS** redirect URLs, so the callback needs a tunnel to the backend.
With ngrok (v3.20+, run `ngrok update` if older) and your free static domain:
```bash
ngrok http --url=<your-domain>.ngrok-free.dev 4000
```
1. https://api.slack.com/apps → *Create New App* → From scratch.
2. *OAuth & Permissions* → add Bot scope **`incoming-webhook`** and the redirect URL
   `https://<your-tunnel>/api/slack/callback`.
3. Copy Client ID / Secret into `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` and set `SLACK_REDIRECT_URI`
   to the same tunnel URL.
4. In the dashboard: click your name (top-left) → **Connect Slack** → pick a channel.
   The tunnel must be running at this moment, otherwise Slack can't redirect back.

If Slack shows *"redirect_uri did not match any configured URIs"*, the Redirect URL in the Slack app is
missing or wasn't saved (click **Save URLs**).

---

## 3. Architecture

```
 React dashboard ──/api──▶ Express API ──▶ Postgres (emails, users)       ◀── source of truth
                               │      └──▶ Elasticsearch (search index)
                               ▼
                         BullMQ queue (Redis, AOF on)  ──▶  Worker(s) ──▶ Ethereal SMTP
                               ▲                                │
                     Bull Board /admin/queues                   ├──▶ Redis rate counters
                                                                └──▶ Slack webhook (on limit hit)
```

### How scheduling works
1. `POST /api/emails/schedule` receives sender, recipients, subject, body, start time, delay and hourly limit.
2. Each recipient becomes one row in the `Email` table. Email *i* gets
   `scheduledAt = startTime + i × delayBetweenEmails`.
3. For every row a **BullMQ delayed job** is added with `delay = scheduledAt − now` and
   **`jobId = email.id`** (`backend/src/queue/emailQueue.ts`).
4. When the delay is over, BullMQ hands the job to the worker (`backend/src/worker.ts`), which sends the email
   and marks the row `SENT` (or `FAILED` after 3 attempts with exponential backoff).

No cron anywhere — the timing is done by Redis sorted sets inside BullMQ.

### Persistence on restart
- **Postgres** holds every email and its status, so the dashboard is always correct.
- **Redis runs with `appendonly yes`** (see `docker-compose.yml`), so the delayed jobs are written to disk
  and survive a Redis restart, not just an API/worker restart.
- Jobs live in Redis, not in Node's memory, so stopping the API or worker loses nothing. When the worker
  starts again it continues with the same jobs: future emails still go out at their time, and emails whose
  time passed while the worker was down are sent right away. Nothing restarts from scratch.

### No duplicate sends (idempotency)
Three layers, from cheapest to strongest:
1. **Queue level** — `jobId = email.id`. BullMQ ignores a second `add` with an existing job id.
2. **Status check** — the worker skips any email whose status is not `SCHEDULED`.
3. **Atomic claim** — before sending, the worker runs
   `UPDATE email SET status='SENDING' WHERE id=? AND status='SCHEDULED'`. Postgres runs this atomically,
   so if two workers ever got the same email, only one gets `count = 1` and sends it.

If the SMTP call throws, the status goes back to `SCHEDULED` so BullMQ's retry can try again.

### Concurrency
`new Worker(..., { concurrency: WORKER_CONCURRENCY })`. Parallel jobs are safe because of the atomic claim
above and because the rate counters are in Redis, not in memory. You can also run several worker processes.

How the two settings work together: the limiter (below) decides **how often** a job may start (one every
2 s), concurrency decides **how many** can be running at the same time. Because an SMTP send can take a few
seconds, a new job can start while the previous one is still sending — so several sends can overlap, while
the start of each send is still at least 2 s apart. With a smaller `MIN_DELAY_BETWEEN_SENDS_MS` (or a
bigger limiter `max`), concurrency lets more emails go out in parallel.

### Delay between emails
Two separate delays:
- **Per-batch delay** (from the compose form): spreads the scheduled times, `startTime + i × delay`.
- **Global minimum delay**: BullMQ's built-in limiter `limiter: { max: 1, duration: MIN_DELAY_BETWEEN_SENDS_MS }`.
  The limiter state is stored in Redis, so it applies across **all** workers — at most one email every
  **2 seconds** by default.

### Hourly rate limit (per sender)
`backend/src/services/rateLimiter.ts`
- Redis key `rate:{sender}:{YYYY-MM-DDTHH}` (UTC hour). Every send does an atomic `INCR` on it; the key
  expires on its own.
- The limit is the batch's "Hourly Limit" (or `MAX_EMAILS_PER_HOUR_PER_SENDER` if left empty).
- If the counter is over the limit, the job is **not failed or dropped**. It's moved back to *delayed*
  (`job.moveToDelayed`) with a new `scheduledAt` in a future hour. Its position in the overflow decides which
  hour: with a limit of 50, overflow #1–50 go to the next hour, #51–100 to the hour after, and so on.
  Each throttled job is rescheduled only once, and the original order is kept.
- Because the counter is in Redis, the limit holds across multiple workers and server instances.

### Slack notification on limit hit
`backend/src/services/slack.ts`
- **Connect:** the dashboard sends you to Slack's OAuth page (`incoming-webhook` scope). Slack redirects to
  `/api/slack/callback`, the backend exchanges the code for a webhook URL and saves it on the user.
  The OAuth `state` is a signed JWT with the user id.
- **Notify:** when a job hits the limit, the worker reads the user's webhook from the DB and POSTs a message.
  A Redis `SET NX` flag (`slack-notified:{user}:{sender}:{hour}`) makes sure it fires **once per sender per
  hour**, not once per throttled email.
- **Not connected:** no webhook means no message, and no crash. Errors are logged, never thrown.
- **Connect later / reconnect:** the webhook is read on every limit hit, so it starts working straight away,
  no redeploy needed. *Disconnect Slack* clears it.

### Search (Elasticsearch)
`backend/src/services/search.ts` — emails are indexed when created and re-indexed on every status change.
The dashboard search bar calls `GET /api/emails?tab=…&search=…`, which runs a `multi_match`
(phrase-prefix) over recipient, subject and body, filtered by the current user and tab. If Elasticsearch is
down, scheduling and sending keep working; only search fails.

### Behaviour under load (1000+ emails at the same time)
Example: 1000 emails, same sender, hourly limit 50, min delay 2 s.
1. All 1000 rows + jobs are created with one `createMany` + one `addBulk` call.
2. The worker sends #1–50, one every 2 s (~100 s).
3. #51–1000 hit the limit. Each is moved once to its hour: #51–100 → next hour, #101–150 → hour +2, … about
   19 hours in total. Slack gets **one** message.
4. Every following hour 50 emails go out, in the original order.

Try it: `npm run load-test -- 1000 20` (in `backend/`), then watch `/admin/queues` and the dashboard.

---

## 4. Features implemented

**Backend**
| Requirement | Where |
|---|---|
| Schedule API + Postgres storage | `routes/emails.ts`, `services/emailService.ts`, `prisma/schema.prisma` |
| BullMQ delayed jobs, no cron | `queue/emailQueue.ts` |
| Worker with configurable concurrency | `worker.ts` |
| Min delay between sends | BullMQ `limiter` in `worker.ts` |
| Hourly limit per sender (Redis) + rescheduling | `services/rateLimiter.ts`, `worker.ts` |
| Multiple senders (Ethereal) | `services/mailer.ts`, `scripts/createEtherealSenders.ts` |
| Persistence across restarts | Redis AOF + Postgres |
| Idempotency | `jobId = email.id` + status check + atomic claim |
| Slack OAuth + notification | `routes/slack.ts`, `services/slack.ts` |
| Elasticsearch search | `services/search.ts` |
| Live BullMQ dashboard | Bull Board in `server.ts` → `/admin/queues` |
| Google OAuth login | `routes/requireAuth.ts` (JWT in an httpOnly cookie) |

**Frontend** (follows `design/`)
| Requirement | Where |
|---|---|
| Google login + redirect to dashboard | `pages/LoginPage.tsx`, `context/AuthContext.tsx` |
| Header with name, email, avatar, logout | `components/layout/UserMenu.tsx` (sidebar user card) |
| Scheduled / Sent tabs with counts | `components/layout/Sidebar.tsx`, `pages/EmailListPage.tsx` |
| Tables: email, subject, scheduled / sent time, status | `components/emails/EmailRow.tsx`, `StatusBadge.tsx` |
| Compose: subject, body, CSV upload with count, start time, delay, hourly limit | `pages/ComposePage.tsx`, `components/compose/*` |
| Loading skeletons, empty states, error toasts | `EmailListSkeleton`, `EmptyState`, `react-hot-toast` |
| Email detail view | `pages/EmailDetailPage.tsx` |
| Search | search bar → Elasticsearch |
| Reusable UI | `components/ui/*` (Button, TextField, Avatar, Spinner, EmptyState) |

Lists refresh every 10 seconds, so you can watch emails move from *Scheduled* to *Sent*.

---

## 5. Assumptions & trade-offs
- **Hour windows are UTC clock hours** (e.g. 10:00–11:00 UTC), not rolling 60-minute windows. Simpler to
  key in Redis and easy to reason about.
- **The min delay is global** (one email every 2 s across all senders) because it uses BullMQ's queue-level
  limiter. A per-sender delay would need custom Redis logic.
- **A throttled job still uses one limiter slot** when it is moved to the next hour. For 1000 emails over
  the limit that is some extra time (2 s each) spent rescheduling, but each job is rescheduled only once.
- **Crash between "SMTP accepted" and "mark SENT":** the email stays `SENDING` and is *not* retried. We
  prefer a rare stuck email over sending twice. A real system would add a cleanup step for old `SENDING`
  rows.
- **Email/password fields** on the login screen are kept to match the Figma, but only Google login is
  implemented (that's what the assignment asks for).
- **Rich-text toolbar and attachments** from the Figma compose screen are not implemented. The body is
  plain text.
- **Bull Board is not behind login**, to keep the demo simple. In production it should be protected.
- Elasticsearch runs without security (local dev only).

---

## 6. Deployment (free tiers)

| Part | Service |
|---|---|
| Frontend | **Vercel** — `frontend/vercel.json` forwards `/api/*` to Render, so the browser only talks to the Vercel domain (cookies + OAuth callbacks work on one HTTPS domain, no ngrok) |
| API + worker | **Render** free web service, with `RUN_WORKER_IN_API=true` (free plan has no separate worker service) |
| Postgres | **Neon** (free) |
| Redis | **Redis Cloud** (free 30 MB) |
| Elasticsearch | **Elastic Cloud** (trial) — `ELASTICSEARCH_URL` + `ELASTICSEARCH_API_KEY` |

**Render settings:** Root directory `backend`, build `npm install && npm run build`, start `npm start`
(runs `prisma migrate deploy`, then the server). Env vars as in `.env.example`, with
`FRONTEND_URL=https://<app>.vercel.app` and both OAuth redirect URIs pointing to
`https://<app>.vercel.app/api/...`.

**Keeping the worker awake:** Render's free plan sleeps after 15 minutes without traffic. A sleeping
worker can't send scheduled emails on time (they would go out late, when it wakes up). A free uptime
monitor (e.g. UptimeRobot) calls `https://<render-app>.onrender.com/api/health` every 5 minutes to keep
the host awake. Scheduling itself is still done only by BullMQ delayed jobs — the monitor just keeps the
free server from sleeping.

---

## 7. Demo checklist
1. `docker compose up -d`, start the API, the worker and the frontend.
2. Log in with Google → dashboard.
3. Connect Slack from the user menu.
4. Compose: upload a CSV of leads, set start = 2 minutes from now, delay 10 s, Send Later.
5. Show the *Scheduled* tab and `/admin/queues` (delayed jobs).
6. **Restart:** stop the API and the worker (Ctrl+C) → start them again → the emails still go out at
   their time and appear under *Sent*.
7. **Rate limit:** compose 6 emails with hourly limit 3 → emails 4+ move to the next hour, and the Slack
   message arrives.
8. Open a sent email → "View on Ethereal".
