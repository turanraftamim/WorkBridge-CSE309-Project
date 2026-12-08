# WorkBridge — CSE309 Project

**WorkBridge** is a full-stack job and service marketplace that connects Bangladesh's skilled and informal workers (electricians, plumbers, cleaners, tutors, designers, developers…) with the people and businesses who need them.

| | |
|---|---|
| 🌐 **Website (GitHub Pages)** | https://turanraftamim.github.io/WorkBridge-CSE309-Project/ |
| 🖥️ **Live server (Render + Neon PostgreSQL)** | https://workbridge-52dg.onrender.com · health check: [/api/health](https://workbridge-52dg.onrender.com/api/health) |
| 👤 **Demo account** | `demo@workbridge.com` / `demo1234` |
| 🛡️ **Admin account** | `admin@workbridge.com` / `admin1234` (change this password after deploying!) |

---

## 🧱 Architecture

```
Browser (HTML/CSS/JS)  ──HTTPS/JSON──►  Express REST API (Node.js)  ──Knex──►  SQL database
  assets/js/app.js                         server/                             SQLite (local)
  assets/js/pages/*.js                     JWT auth · bcrypt · helmet          PostgreSQL (production)
```

- **Front end:** plain HTML, CSS and JavaScript, so there's no build step. One design system (`assets/css/style.css`) with light and dark mode.
- **Back end:** Node.js + Express REST API (`server/`).
- **Database:** SQL through Knex. **SQLite** runs locally with zero setup; **PostgreSQL** is used in production when `DATABASE_URL` is set.
- **Two modes, same code:**
  - **Live mode:** when the server is running, the site uses the API and a real shared database. Everyone sees the same jobs and messages.
  - **Demo mode:** with no server (e.g. plain GitHub Pages), the site still works fully and saves data in the visitor's browser. The footer shows which mode is active.

## ✨ Features

**For workers and employers**
- Register / log in / log out, protected pages, "keep me logged in"
- Search jobs and services: keyword, city, category, job type, budget, urgent, remote, sort, pagination, shareable URLs
- Job details: apply with a note and a rate, save, share, message the poster, report the post, similar jobs
- Post / edit jobs or services with live preview, quality tips and draft autosave
- My posts: close / reopen / delete, review applicants, shortlist, hire, decline, message
- Applications tracker with progress and withdraw (with undo)
- Saved jobs, notifications (mark read / delete with undo), real-time-ish messaging (updates every 5 s)
- Dashboard with personalised recommendations and profile strength
- Profile editor, settings (dark mode, notification and privacy switches, change password, delete account)

**Admin panel** (`admin.html`, admins only)
- Overview stats: members, posts, applications, hires, items needing attention, posts by category
- Users: search, filter, verify, suspend / reactivate, make admin, reset password (temporary password), delete
- Posts: search, filter, take down / restore (owner is notified), delete
- Reports: review reported posts, take down, resolve, dismiss
- Support inbox: messages from the contact form, reply by email, resolve, delete

**Security**
- Passwords hashed with **bcrypt**; sessions use signed **JWT** tokens (7 days)
- Every write checks permissions on the server (owner-only edits, admin-only routes, chat members only)
- Input validation on every endpoint; parameterised SQL (no SQL injection); output escaped in the UI (no XSS)
- `helmet` security headers + Content-Security-Policy, CORS allow-list, rate limiting (stricter on login and register)
- Suspended accounts are locked out immediately

## 🧠 HCI / UX principles

- **Visibility of system status:** toasts after every action, loading states, unread badges, a "waking up the server" message on cold start.
- **User control and freedom:** undo for close, withdraw and delete; cancel on every dialog; Escape closes menus.
- **Error prevention and recovery:** specific inline validation (also from the server, shown next to the right field); confirmation before anything permanent; draft autosave.
- **Consistency and recognition:** shared header and footer, breadcrumbs, highlighted current page, visible filter chips.
- **Accessibility:** semantic HTML, skip link, labelled fields, ARIA states, keyboard-navigable tabs and menus, visible focus, 44px touch targets, reduced-motion support, dark mode.
- **Responsive:** from 320px phones to wide desktops. Admin tables turn into cards on mobile.

## 📁 Project structure

```
├── *.html                      # 20 pages (index, search, job-details, post-job, dashboard, admin, …)
├── assets/
│   ├── css/style.css           # design system
│   └── js/
│       ├── config.js           # API address (empty = demo mode)
│       ├── seed.js             # sample data (shared by browser demo + database seed)
│       ├── app.js              # data layer (API or browser), auth, layout, UI helpers
│       └── pages/*.js          # one script per page
├── server/
│   ├── index.js                # entry point (npm start)
│   ├── app.js                  # Express app, security middleware, static site
│   ├── db.js                   # Knex connection + database schema
│   ├── seed.js                 # loads sample data into the database
│   ├── auth.js · lib.js        # JWT auth, validation, mappers
│   ├── routes/api.js           # public + member API
│   ├── routes/admin.js         # admin API
│   └── test/api.test.js        # API tests
├── render.yaml                 # one-click Render deployment
└── .github/workflows/          # GitHub Pages deploy + automated tests
```

## 💻 Run locally

Requires **Node.js 18+**.

```bash
npm install
npm start
# → http://localhost:3000  (creates data/workbridge.db and fills it with sample data)
```

- `npm test` runs the API tests (SQLite in memory). Set `TEST_DATABASE_URL` to test against PostgreSQL.
- `npm run seed` wipes the database and restores the sample data.
- Copy `.env.example` to `.env` to change settings.

## 🚀 Deploy the server (backend + database)

### One click on Render
1. Sign in to [render.com](https://render.com) with GitHub.
2. Create a free PostgreSQL database at [neon.tech](https://neon.tech) and copy its connection string (**Connect** → `postgresql://…`).
3. On Render: **New → Blueprint**, choose this repository, paste the Neon string into `DATABASE_URL` when asked, then **Deploy**.
4. When it's live (about 3–5 minutes), open `https://<your-service>.onrender.com`. That's the full site with the real database.
5. To make the GitHub Pages site use the same server, set the API address in `assets/js/config.js`:
   ```js
   window.WB_CONFIG = { apiBase: "https://<your-service>.onrender.com/api" };
   ```
6. **Log in as admin and change the admin password** (Settings → Change password).

> **Free-plan notes:** the free server sleeps after 15 minutes without visitors, so the first visit after that takes about a minute (the site shows a "waking up" message). The database lives on Neon's free plan, which doesn't expire (Render's own free database is deleted after 30 days, so it isn't used). The server creates the tables automatically on first start.

### Environment variables

| Name | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string. Empty = SQLite file in `data/` |
| `JWT_SECRET` | Long random string for signing logins (**required** in production) |
| `CORS_ORIGINS` | Comma-separated sites allowed to call the API (e.g. your GitHub Pages URL) |
| `SEED` | `false` to start with an empty database instead of sample data |
| `PORT` | Port to listen on (default 3000) |

## 🔌 API overview

All responses are JSON. Errors look like `{ "error": "message", "field": "email" }`. Authenticated routes need `Authorization: Bearer <token>`.

| Method & path | Who | What |
|---|---|---|
| `POST /api/auth/register` · `POST /api/auth/login` | anyone | create account / log in → `{ token, user }` |
| `GET /api/bootstrap` | anyone | everything the current page needs (public jobs, or the member's data) |
| `GET/PATCH/DELETE /api/me` · `POST /api/me/password` | member | profile, settings, password, delete account |
| `GET /api/jobs` · `GET /api/jobs/:id` | anyone | list / view posts |
| `POST /api/jobs` · `PATCH/DELETE /api/jobs/:id` | member / owner | create, edit, close, delete posts |
| `POST /api/jobs/:id/apply` · `PATCH /api/applications/:id` | member | apply; owner shortlists/hires/declines; applicant withdraws |
| `PUT/DELETE /api/saved/:jobId` | member | save / unsave |
| `GET/POST /api/conversations` · `POST /api/conversations/:id/messages` | member | messaging |
| `PATCH/DELETE /api/notifications/:id` · `POST /api/notifications/read-all` | member | notifications |
| `POST /api/jobs/:id/report` · `POST /api/contact` | member / anyone | report a post, contact support |
| `/api/admin/*` | admin | stats, users, posts, reports, support inbox |

## 🗄️ Database tables

`users` · `jobs` · `applications` · `saved_jobs` · `conversations` · `conversation_members` · `messages` · `notifications` · `reports` · `contact_messages`. They're defined in `server/db.js` and created automatically on first start.
