# 🏏 Cricket Auction — Live (IPL-style)

A full platform for running IPL-style player auctions: organisers set up
tournaments, players register themselves, and team owners bid live from their
own devices while the auctioneer runs the room.

**Milestones 1 & 2 are complete** — accounts & roles, a tournament CMS, a public
player-registration form, and the real-time auction, all saved to a database.

---

## ▶️ How to run it (step by step — no coding needed)

You need **Node.js** installed once (the "LTS" version from https://nodejs.org).

1. **Open a terminal** in this folder (`cricket-auction`).
   - Mac: right-click the folder → *New Terminal at Folder*.
   - Windows: open the folder, click the address bar, type `cmd`, Enter.

2. **Install everything** (first time only):
   ```
   npm install
   ```

3. **Start the app:**
   ```
   npm run dev
   ```
   The browser opens at **http://localhost:5173**. The database and an initial
   demo tournament are created automatically the first time. Leave the terminal
   open — closing it stops the app.

---

## 🔑 Log in and explore (demo accounts)

A demo tournament ("Demo Premier League", 4 teams) is pre-loaded. Log in with any
of these — **password `password123`**:

Owners and admins log in by **email**; team owners log in by **username**.

| Login | Type | Role | What they can do |
|---|---|---|---|
| `owner@demo.com` | email | Owner | Create tournaments, set rules, assign the admin |
| `admin@demo.com` | email | Admin | Approve players, manage teams, run the auction |
| `mumbai` | username | Team owner | Bid in the auction |
| `chennai` | username | Team owner | Bid in the auction |
| `bangalore` | username | Team owner | Bid in the auction |
| `kolkata` | username | Team owner | Bid in the auction |

To feel the live auction, open several browser tabs (or phones on the same
Wi-Fi): log in as `admin@demo.com` in one, and a team owner in each of the
others. The admin clicks **Launch auction** → **Start**, and everyone bids live.

---

## 🧭 The full flow

1. **Owner** signs up, creates a tournament (number of teams, squad size, budget,
   base price, bid increment, timers), and brings in an **Admin** — either by
   typing their email, or with a **"Create admin invite link"** they can share.
2. **Admin** names the teams and gives each a **Team Owner login** — a
   **username + password** (per-team **"Set login"** button). Team owners don't
   need an email; they just sign in with that username. The Admin also shares
   the **public registration link** (all on the tournament console).
3. **Players** open that link and submit their Name, Age, type, and photo — no
   account needed. Submissions land in the Admin's **approval queue**.
4. **Admin** approves players, then clicks **Launch auction**.
5. **Team owners** open the auction room and bid live. Budgets, timers, and the
   minimum-squad reserve are all enforced by the server. Results save to the
   database, so the console always shows who bought whom and for how much.

> **Note on logins:**
> - **Admin** — email-based. Either type their email, or send a **"Create admin
>   invite link"** (single-use); they sign up/log in and become admin.
> - **Team owners** — username-based. The admin sets a **username + password**
>   for each team ("Set login") and hands those to the owner. No email required.

---

## 🔧 Adjusting a tournament

Everything is editable in the app (no file editing needed): create tournaments
with any number of teams and rules on the dashboard, and manage teams, owners,
players, and registration from each tournament's console. The budget per team is
always **budget-per-slot × max squad size** (your "10,000 × players" rule).

---

## 🗂️ What's inside

```
cricket-auction/
├─ server/                 ← Node + Express + Socket.IO, pure-JS JSON data store
│  └─ src/
│     ├─ db.js             ← the JSON-file data store (no native build needed)
│     ├─ repo.js           ← ALL database queries live here (see "AWS" below)
│     ├─ auth.js           ← passwords (bcrypt) + login tokens (JWT)
│     ├─ auction.js        ← the auction rules engine (bids, timers, budgets)
│     ├─ auctionManager.js ← one live auction per tournament + saves results
│     ├─ seed.js           ← demo accounts + demo tournament
│     ├─ routes/           ← auth, tournament/team/player API, public form
│     └─ index.js          ← the server (REST + real-time)
└─ client/                 ← React app
   └─ src/
      ├─ pages/            ← login, dashboard, tournament console, auction, register
      └─ components/       ← the auction screens and widgets
```

Runtime data lives in `server/data/` (the database) and `server/uploads/`
(player photos). Both are created automatically and are safe to delete if you
ever want a clean slate (you'll get the demo data back on next start).

---

## ☁️ Moving to AWS later

- **Database:** today it's a single JSON file (`server/data/auction.json`) for
  zero-setup, zero-build local use — it runs on any OS and Node version. Every
  read/write is isolated in `server/src/repo.js`, so switching to a managed
  database (**Amazon RDS / Postgres** or **DynamoDB**) means changing that one
  file, not the whole app.
- **Photos:** uploaded to `server/uploads/` locally; on AWS these would move to
  **S3** (the upload code is isolated in `routes/publicRoutes.js`).
- **Secrets:** set a real `JWT_SECRET` environment variable in production.

---

## ✅ Built so far
- Accounts, login, and per-tournament roles (Owner / Admin / Team Owner)
- Tournament CMS: create tournaments, assign admin, manage teams & owners
- Self-serve public player registration (Name, Age, type, photo) + approval queue
- Real-time auction: server-controlled 15s→10s timers, +1,000 bids from a 2,000
  base, auto budgets, minimum-squad reserve, sold/unsold, admin controls
- Every sale saved to the database and shown on the console

## ☁️ Deploying to AWS (shareable demo)
See **`DEPLOY-AWS-EC2.md`** for a click-by-click guide to run this on a free-tier
EC2 instance with a public link. The server is production-ready: it serves both
the web app and the live auction from one port (set `PORT`, defaults to 3001).
A `Dockerfile` is included as an alternative.

## 🔜 Possible next steps
- A managed database (RDS) + S3 for photos when the demo grows into the real thing
- Email invites for admins/team owners
- Resume a live auction after a server restart (today a restart means re-launch)
- Export results (CSV / printable team sheets)
