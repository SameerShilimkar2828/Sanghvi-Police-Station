# Sanghvi Police Station – Complaint Management App

Mobile-first PWA (English / मराठी / हिन्दी) for **Sanghvi Police Station, Pimpri-Chinchwad**.
Developer credit: **Prashant Shitole Sarkaar** (shown under the logo on every screen).

> **This is a record-keeping tool.** Recording a complaint here is not registering an FIR. Official FIR registration remains
> subject to the procedures of the Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 and the authority of the police station.
> The disclaimer is shown in all three languages on every screen.

## What it does

| Role | Access |
|---|---|
| **Public** (mobile + OTP, no account) | Register a *general* complaint (9 plain categories, up to 3 photos/PDFs), get a reference no. `SPS-YYYY-NNNNNN`, track status with reference + mobile. **No BNS lookup, no criminal classification, sees no other records.** |
| **Police staff** (login created by the SPI) | Dashboard (stats, search, filters), complaint detail, status updates + notes (optionally visible to complainant), assign officer, **Register New Complaint** with BNS-linked classification and **BNS section pop-up**, enter existing FIR/crime records. |
| **Senior Police Inspector (admin)** | Everything staff can do, plus **Police personnel**: add / edit / deactivate / reactivate / reset password. Ranks: Constable, Head Constable, ASI, PSI, Marshal, Detective/DB staff (+ API, PI, SPI). Each person gets an access role, duty role and posting. Only the SPI can create or change accounts. |

**Access control is enforced on the server**, not just the UI: `/api/staff/*` (BNS search, all records, attachments) needs a staff/admin token, `/api/admin/*` needs an admin token, the public submit endpoint rejects any `bns_section`/`record_type`/`status` field and criminal categories. The user row is re-checked on every request, so deactivating someone logs them out immediately.

### BNS lookup (staff & admin only)
On *Register New Complaint*, type a section number (or part of it, Devanagari digits work too) in the **BNS section** field → a pop-up lists matching sections from the built-in table (searchable by number or by title in English/Marathi/Hindi). Each row shows **Criminal offence** or **Not an offence by itself** (definitions / general provisions); selecting one shows cognizable / bailable / indicative maximum punishment, then *Assign to complaint*. Criminal categories require a BNS section.

> ⚠️ **Verify the BNS table.** `server/bns-data.js` is a curated subset (~100 commonly used sections) written for quick look-up. Section numbers, Marathi/Hindi titles and the cognizable/bailable/punishment indicators are **indicative** and must be checked against the official gazette text and the BNSS First Schedule before anyone relies on them (and the Marathi/Hindi legal wording ideally reviewed by the station's legal cell). Add or correct rows in that file; they are re-synced into the database on every start.

## Run it (5 minutes)

Requires Node.js 20+.

```bash
npm install
npm start              # http://localhost:3000
```

On the **first start** an admin (Senior Police Inspector) account is created and a random password is printed once in the console
(and saved to `data/FIRST_RUN_CREDENTIALS.txt` – delete the file after noting it). Username defaults to `spi`; you are forced to change the password at first login.
Set `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `.env` to choose them yourself (see `.env.example`).

Then: log in → **Police personnel** → **Add person** to create staff accounts.

Try it with sample data (**testing only**, known passwords): `npm run demo` → logins `demo.constable`, `demo.psi`, `demo.db`, and `spi`, all with `Demo@1234`.

```bash
npm test               # API smoke tests: RBAC, BNS gating, OTP, lockout, deactivation, ...
node scripts/check-i18n.mjs   # confirms every UI string / error code exists in en, mr and hi
```

### Data storage
Everything (users, complaints, BNS table, **attachments as BLOBs**, OTPs, audit log) is in one SQLite file: `DB_PATH` (default `data/sanghvi.db`). Back it up regularly (copy the file while the app is stopped, or use `sqlite3 data/sanghvi.db ".backup backup.db"`). Passwords are bcrypt-hashed; OTPs are stored hashed.

### OTP / SMS
By default `OTP_MODE=demo`: no SMS gateway is available out of the box, so the OTP is **shown on screen** so the flow can be used and tested. **Before real public use**: register with an SMS provider (MSG91, Twilio, Kaleyra…; DLT template registration is mandatory in India), implement `sendSms()` in `server/sms.js`, and set `OTP_MODE=sms`. Until then, anyone can "verify" any number, so do not publish the demo mode openly.

### Logo (replace the placeholder)
The official Maharashtra Police emblem is **not bundled** (I cannot supply the official artwork; use only with the station's/department's authorisation). A clearly labelled placeholder is at:

`public/img/maharashtra-police-logo.svg`

Replace that file with the official logo (same name, or change `LOGO_URL` at the top of `public/js/app.js`). Then regenerate the home-screen icons: `node scripts/make-icons.js path/to/logo.png` (needs Playwright), or replace `public/img/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` by hand. The credit "Prashant Shitole Sarkaar" sits directly below the logo in the header (`public/js/app.js`, class `credit`).

## Deploy (needed for phones to install it)
PWA install and the service worker need **HTTPS** (localhost excepted). Any host that runs Node/Docker with a **persistent disk** works (SQLite is a file):

* **Docker anywhere**: `JWT_SECRET=$(openssl rand -hex 32) docker compose up -d --build` (data in the `sps-data` volume) and put it behind HTTPS (Caddy / nginx / Cloudflare).
* **Render / Railway / Fly.io**: create a web service from this folder (Dockerfile or `npm start`), attach a persistent disk at `/data`, set env `DB_PATH=/data/sanghvi.db`, `JWT_SECRET=<long random>`, `TRUST_PROXY=1`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`. Use the first-run credentials from the logs.
* Quick phone test without hosting: run locally and expose with a tunnel (`cloudflared tunnel --url http://localhost:3000`) – gives a temporary HTTPS link.

Keep one instance only (SQLite). Set `JWT_SECRET` in production.

## Install on phones

**Android (PWA):** open the link in Chrome → ⋮ menu → *Install app* / *Add to Home screen*. (The app also has an *Install this app* button in the footer.)
**iPhone (PWA):** open the link in **Safari** → Share → *Add to Home Screen*. (iOS only allows PWA install from Safari.)

### Android APK (packaged)
`mobile/` is a [Capacitor](https://capacitorjs.com) wrapper that loads your deployed HTTPS app inside a native shell (the backend must be hosted, so the app uses `server.url`).

1. Deploy the app, then put its URL in `mobile/capacitor.config.json` → `server.url`.
2. **Easiest (no local Android tools):** push this repo to GitHub → *Actions* → **Build Android APK** → *Run workflow* → download `sanghvi-police-debug-apk` from the run's artifacts → copy to the phone and install (allow "install unknown apps").
3. **Locally:** install Android Studio + JDK 21, then `cd mobile && npm install && npx cap add android && npx cap sync && npx cap open android` → *Build ▸ Build APK(s)*.
4. For Play Store / wide distribution create a signed release build (Android Studio ▸ Build ▸ Generate Signed Bundle/APK). Alternative: [PWABuilder](https://www.pwabuilder.com) can package the hosted URL as an Android package.

### iOS app
A native iOS build needs a **Mac with Xcode** and an Apple Developer account (paid) for TestFlight/App Store/Enterprise distribution:
`cd mobile && npm install && npx cap add ios && npx cap sync && npx cap open ios` → set signing team → *Product ▸ Archive* → upload to TestFlight. Without an Apple account the PWA route above is the practical way for iPhone users.

> The workflow and Capacitor config were written without access to Android/iOS build tooling in the authoring environment; expect to adjust on first run.

## Project layout
```
server/   index.js · db.js (schema) · auth.js · bns-data.js · routes/{auth,public,staff,admin}.js · seed.js · sms.js
public/   index.html · manifest · sw.js · css/app.css · js/{app,core,i18n,public,staff,bns,admin}.js · img/
mobile/   Capacitor wrapper         test/   API smoke tests         scripts/   i18n check, icon generator
```

## Security & privacy notes
* Login lockout (5 wrong attempts → 15 min), rate limits on login/OTP/submit/track, 8-hour tokens kept only in `sessionStorage`, strict CSP via helmet, attachments type-checked by file signature and served only to police users, audit log of logins/changes (`/api/admin/audit`).
* Complaints contain personal data; apply the station's/department's data-protection and retention policy (DPDP Act 2023) and restrict server/DB access and backups.
* Public tracking shows only status and general progress notes explicitly marked visible; never BNS sections, officer names or internal notes.

## Known limits
Station name/spelling and locality list are in `server/constants.js` and `public/js/i18n.js` ("Sanghvi" is used as given; the locality is often written "Sangvi"). OTP is demo mode until SMS is wired. The BNS table is a verified-before-use subset. No automatic APK/IPA was built in the authoring environment.
