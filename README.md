# Floor

A tournament desk for British Parliamentary and Asian Parliamentary debating. One organizer manages registration, matchups and ballots. Everyone follows one read-only page per tournament.

## Run locally

Use Node 22.12+ or Node 24, npm, and PostgreSQL command-line tools. PostgreSQL 17 is the recommended development/deployment baseline.

```sh
npm ci
npm run db:local
npm run setup:local
npm run dev
```

Open **http://127.0.0.1:5173**. Your organizer email and generated password are in the ignored `.env` file. `setup:local` creates that file only if it does not exist. Re-running it deliberately provisions the configured organizer and revokes old sessions. The native database helper stores this project's data in `.local/postgres` and uses localhost port 55432, separate from a system PostgreSQL service. Stop that database with `npm run db:stop` when it is no longer needed.

Alternatively, start PostgreSQL 17 with `docker compose up -d db`, copy `.env.example` to `.env`, set `DATABASE_URL=postgresql://floor:floor-local-only@127.0.0.1:5432/floor`, and choose your organizer credentials and a random session secret of at least 32 characters. Then run `npm run db:migrate`, `npm run organizer:create`, and `npm run dev`. The compose credentials are for the local-only database, not production.

## Run a competition

1. Create a tournament and choose BP or AP and its preliminary-round count.
2. Add teams, speakers and judges. BP needs a multiple of four teams; AP needs an even field. Both need at least as many non-swing teams as the break size (four by default). There is no application team-count maximum.
3. Generate a draw, review or swap teams/positions, and assign an odd voting panel and chair to every room.
4. Release the draw. Share the tournament's single **Shared page** URL with everyone.
5. Enter each ballot, check the speaker assignments and confirm the result. A saved draft does not count.
6. Complete the round to publish its results and update team standings. Repeat for the remaining preliminaries.
7. Choose the break size (AP: any size of two or more; BP: 4, 6, 8, 12, 16, 24…) and review the qualifiers. Explicitly resolve any ties affecting qualification or seeding and record why.
8. Run BP's final, or AP's semifinals and final. Knockout ballots need decisions only. Completing the final publishes the champion and individual standings.

Format and roster membership become fixed after the first draw is released; names remain correctable. The app assumes full participation throughout the event. Judges give their ballots to the organizer; there are no judge submission links, participant accounts, substitutions or forfeit workflows.

BP uses agreed panel placements and marks. AP records every voting judge's ballot, chooses the majority winner, then averages only the majority judges' marks for **both** teams. Reply marks count once. Standings compare exact rational values before display rounding.

Use **Review / correct result** to change an accepted result. Provide a reason; the original values remain in correction history. Already-released matchups stay fixed. Review any draft draw or unplayed break affected by the correction before continuing.

Use **Standings & break** for CSV exports. Browser printing is supported on draw, standings and shared-page views. CSV exports escape spreadsheet formulas in text fields.

## Verify

The native database helper creates separate `floor_test` and `floor_browser_test` databases. Test setup refuses database names without the `_test` suffix. The suites reset only their configured test databases, so point these variables at disposable databases.

```sh
npm run typecheck
npm test
npm run test:browser
npm run build
npm run test:production
```

Set `TEST_DATABASE_URL` and `BROWSER_DATABASE_URL` for other disposable PostgreSQL instances. API tests use the real database and normal authenticated application operations. Browser tests start the development servers, use an isolated organizer account and exercise both tournament formats with a separate anonymous public viewer. They use installed Chrome when available, otherwise Playwright's Chromium; install it with `npx playwright install chromium` if needed. Close an unrelated app on ports 3001/5173 before running browser tests.

The production check starts the built Node service on local port 3101 and verifies its assets, database health and the provisioned organizer's secure cookie session. It uses your local `.env` and does not reset tournament data.

The implementation plan, acceptance ledger and story traceability are under `docs/plans` and `docs/metrics`. Metric states require observed evidence; test counts alone are not a completion criterion.

## Production deployment

Build with `npm ci` and `npm run build`. Serve the app with `NODE_ENV=production npm start`, using a supported PostgreSQL database. The Node service serves the built React UI and API from the same origin. It automatically applies pending migrations at startup.

Configure:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Server-side PostgreSQL connection string with the provider's required TLS settings. |
| `SESSION_SECRET` | A random secret of at least 32 characters; keep it stable across restarts. |
| `APP_ORIGIN` | The full public origin, such as `https://floor.example.com`. |
| `PORT` | HTTP port; defaults to 3001. |
| `HOST` | Bind address; defaults to all interfaces in production and loopback in development. |
| `ORGANIZER_EMAIL`, `ORGANIZER_PASSWORD` | Used only by explicit organizer provisioning. |

Provision the organizer once with `npm run organizer:create`, or, in the production container, `node build/server/manage.js organizer`. Use HTTPS through a trusted reverse proxy; production session cookies are secure, HttpOnly and SameSite Strict. Sessions live in PostgreSQL and survive application restarts. The configured frontend origin is checked on browser state-changing requests. Database credentials are never sent to React.

A multi-stage Dockerfile is included for an ordinary container host. Supply PostgreSQL and the environment separately. This project does not provision a cloud account or publish itself automatically.

## Back up and restore

With PostgreSQL client tools available, run:

```sh
npm run db:backup
```

The default output is an ignored `.local/backups` custom-format PostgreSQL dump. An explicit destination can be passed after `--`. Database credentials are passed to `pg_dump` through its environment, not printed. Copy backups to storage you control before changing machines or database services. Restore a selected dump into a separate PostgreSQL database using `pg_restore`, configure that database in `DATABASE_URL`, then verify the organizer workspace and shared results before switching traffic.

Production Node images do not include PostgreSQL client binaries; run backups from an administrative environment with a compatible `pg_dump` version or use the managed database provider's backup facility.
