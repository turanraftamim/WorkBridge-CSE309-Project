# WorkBridge — CSE309 Project

**WorkBridge** connects Bangladesh's skilled and informal workers (electricians, plumbers, cleaners, tutors, designers, developers…) with the people and businesses who need them.

🔗 **Live demo:** https://turanraftamim.github.io/WorkBridge-CSE309-Project/

> **Demo login:** `demo@workbridge.com` / `demo1234` (there is also a "Fill in demo account" button on the login page). You can also register a new account.

---

## ✨ What it does

Everything works in the browser — no server required — so it runs on GitHub Pages. Data is stored in `localStorage` and pre-filled with realistic sample data.

| Area | Features |
|---|---|
| **Home** | Hero search (keyword + city), category tiles with live counts, latest jobs, “I want work / I want to hire” tabs, testimonials, call to action |
| **Find work** | Keyword search, city, Jobs/Services toggle, category, job type, budget, urgent & remote filters, sorting, pagination, removable filter chips, shareable URLs, mobile filter drawer |
| **Job details** | Breadcrumbs, full description, budget & facts, poster profile, apply modal with validation, save, copy link, message poster, similar jobs, sticky mobile apply bar |
| **Post a job / service** | Step-by-step form, skill tags, budget types, inline validation, **live preview**, quality tips checklist, **draft autosave**, edit mode |
| **My posts** | Filter by status, close / reopen (with undo), delete (with confirmation), review applicants, shortlist / hire / decline, message applicants |
| **Applications** | Status stats, progress timeline, “what happens next” hints, filters, withdraw (with confirmation + undo) |
| **Saved jobs** | Bookmark from anywhere, remove closed posts |
| **Messages** | Conversation list + search, threads with dates, send messages, simulated replies, unread badges, mobile list/thread view |
| **Notifications** | Unread filter, mark read / mark all, delete with undo, badge in header |
| **Dashboard** | Real stats, personalised job recommendations (skills + city), profile strength checklist, recent activity & posts |
| **Profile & settings** | Profile editor with completeness meter, skill suggestions, unsaved-change warning; dark mode, notification & privacy switches, change password, reset demo data, delete account |
| **Auth** | Register (role, password strength, validation), log in, log out, protected pages redirect back after login |

## 🧠 HCI / UX principles applied

- **Visibility of system status** — toasts after every action, loading states on buttons, unread badges, progress bars.
- **User control & freedom** — undo for close/withdraw/delete-notification, cancel on every dialog, Escape closes menus and dialogs.
- **Error prevention & recovery** — inline, specific validation messages; confirmation before anything permanent; draft autosave.
- **Consistency** — one design system (`assets/css/style.css`) and one shared header/footer for all pages.
- **Recognition over recall** — clear labels with icons, breadcrumbs, current page highlighted, filter chips show what's applied.
- **Accessibility** — semantic HTML, skip link, labelled form fields, `aria-*` states, keyboard-navigable tabs and menus, visible focus rings, 44px touch targets, `prefers-reduced-motion`, good colour contrast, dark mode.
- **Responsive / mobile-first** — works from 320px phones to wide desktops.

## 📁 Project structure

```
├── index.html, search.html, job-details.html, post-job.html, …   # 19 pages
├── 404.html
├── assets/
│   ├── css/style.css          # design system (tokens, components, layouts, dark mode)
│   ├── img/favicon.svg
│   └── js/
│       ├── app.js             # data store + seed data, auth, header/footer, toasts, dialogs, validation
│       └── pages/*.js         # one script per page
└── .github/workflows/pages.yml  # auto-deploy to GitHub Pages
```

## 🚀 Deploy on GitHub Pages

**Option A — GitHub Actions (included):**
1. Go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Push to `main`. The workflow publishes the site automatically (see the **Actions** tab).

**Option B — from the branch:**
1. **Settings → Pages → Source: Deploy from a branch**.
2. Branch **main**, folder **/ (root)** → **Save**.

The site will be live at `https://<username>.github.io/<repo-name>/` within a minute or two.

## 💻 Run locally

No build step. Open `index.html` directly, or serve the folder:

```bash
python -m http.server 8000
# then open http://localhost:8000
```

## ⚠️ Notes

This is a front-end academic prototype. Accounts, posts and messages are stored only in your browser's `localStorage` and passwords are only lightly obfuscated — do not use real passwords. Use **Settings → Reset demo data** to restore the original sample data.
