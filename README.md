# Setter Dashboard

EOD report tracker for appointment setters and closers, in Systemised Scaling
branding (theme lifted from www.systemised-scaling.com). Self-owned static
site (free to host) storing every report in a **Google Sheet** Tom owns. No
Lovable, no Supabase, no logins.

## The links

- **`/`** (site root) — the setter's form (share this one). Sections:
  - **Dials:** dials made, dials answered, meetings proposed, meetings booked (dials)
  - **Cold Email:** emails responded to, meetings proposed (email), meetings booked (email)
  - **LinkedIn:** connection requests, accepts, DMs sent, replies, positive replies, meetings booked (LI)
  - **Sales Rep Hiring:** messages sent, hiring links sent, rep applications submitted
  - **Miscellaneous:** messages sent, dials made, meetings proposed, meetings booked
  - Notes + objections heard. One report per setter per day — resubmitting
    the same day updates the row instead of duplicating it.
- **`/#/closer`** — the closer's form (share this one with closers). Sections:
  - **Calls:** meetings scheduled, meetings held (shows), no-shows / rescheduled
  - **Qualification:** calls qualified
  - **Offer & Close:** offers made, deals closed, cash collected, cash
    collected (installments), upsell cash collected
  - Notes + objections heard. Same upsert behavior as the setter form (one
    report per closer per day).
- **`/#/client-eod`** — the client EOD form, for home improvement
  appointment-setting clients (share this one with those setters).
  Sections:
  - **Leads:** ad leads assigned, leads contacted, leads reached
  - **Booking:** quotes booked, quotes held (ran), no-shows / cancelled
  - **Close:** deals closed, revenue closed ($)
  - Setter picks the client from a dropdown (managed by Tom, see below),
    plus their own name. Notes + objections heard. Same upsert behavior
    (one report per client per day).
- **`/#/hq-ss-2417`** — Tom's analytics (path defined in
  [`src/lib/paths.ts`](src/lib/paths.ts)), with views in the sidebar:
  - **Setter Analytics:** KPIs, a Rates panel (pickup rate, proposed rate,
    booking rate, email booking, LI accept rate, hiring application rate),
    meetings-booked-per-day chart stacked by channel, channel breakdown,
    hiring funnel, recent reports.
  - **Closer Analytics:** KPIs, a Rates panel (show rate, qualification
    rate, offer rate, close rate), a Cash breakdown panel (upfront /
    installments / upsell), a monthly total-cash-collected projection,
    cash-collected-per-day chart stacked by cash type, funnel (scheduled →
    held → qualified → offers → closed), recent reports.
  - **Clients:** a separate roster from the setters/closers above, for
    home improvement clients. "+ Add Client" creates a client (no report
    needed first); clicking a client card opens its own EOD dashboard —
    KPIs, a Rates panel (contact / reach / booking / show / close rate), a
    contacted-vs-booked-vs-closed chart, and its recent reports — scoped to
    just that client, with its own date range filter.
  - Setter/Closer Analytics filter by setter/closer and date range.

There's no login. The dashboard is hidden only by its unguessable URL and
nothing on the setter/closer-facing forms links to it — keep that URL
private. Any unknown path falls back to the setter form.

## Backend (already set up)

The "database" is Tom's "Setter EOD Reports" Google Sheet with
[`apps-script/Code.gs`](apps-script/Code.gs) deployed inside it as a web app
(Extensions → Apps Script → Deploy → Web app, Execute as: Me, access:
Anyone). The `/exec` URL is baked into `API_URL` in
[`src/lib/api.ts`](src/lib/api.ts).

The script auto-creates six tabs: **Reports** / **Setters** (setter form
data + dropdown names), **CloserReports** / **Closers** (closer form data
+ dropdown names, same upsert-per-day behavior), and **ClientReports** /
**Clients** (client form data + the client roster, which the dashboard's
"+ Add Client" button appends to directly). All data lives in the Sheet.

If Code.gs changes, re-paste it in Apps Script and **Deploy → Manage
deployments → edit (pencil) → Version: New version** so the same /exec URL
keeps working.

To change the setter metrics later, update `SETTER_EOD_FIELDS`/
`SETTER_EOD_SECTIONS` in [`src/lib/setterEodFields.ts`](src/lib/setterEodFields.ts)
and `METRIC_KEYS` in `Code.gs`. To change the closer metrics, update
`CLOSER_EOD_FIELDS`/`CLOSER_EOD_SECTIONS` in
[`src/lib/closerEodFields.ts`](src/lib/closerEodFields.ts) and
`CLOSER_METRIC_KEYS` in `Code.gs`. To change the client metrics, update
`CLIENT_EOD_FIELDS`/`CLIENT_EOD_SECTIONS` in
[`src/lib/clientEodFields.ts`](src/lib/clientEodFields.ts) and
`CLIENT_METRIC_KEYS` in `Code.gs` (new columns are appended to the
respective sheet's header).

## Run locally

```sh
npm install
npm run dev        # http://localhost:5180
```

Tip: point the app at a different backend without rebuilding via the browser
console: `localStorage.setItem('eod_api_url', 'https://…/exec')`.

## Deploy

`npm run build` outputs a fully static `dist/` (relative paths + hash
routing), so it works on any static host — GitHub Pages, Netlify, Vercel,
Cloudflare Pages — with no special configuration.
