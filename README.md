# Foxglove Library & Reading Challenge Tracker

A full-stack reading companion for a fictional neighbourhood library: a personal
shelf, three collections, one autumn season. The interface is designed like a
printed library pamphlet rather than an admin dashboard.

![Foxglove Library preview](docs/preview.jpg)

> **Build status:** Phase 10B shared-platform data foundation is complete; the
> legacy single-reader application remains operational. The shared platform has
> an empty initial catalogue, separate per-user data contracts, explicit setup,
> and no automatic seeding or legacy data import. My Shelf presents Fiction,
> Non-Fiction, and Finished on one interactive spine-first 3D wooden bookshelf,
> with varied book proportions, natural shelf rows, per-list read counts, and a
> cover preview before the reading-log dialog opens. Completing a book moves it
> into the Finished compartment automatically. The hero now features a short film
> with saved playback position, the shelf appears before the season statistics,
> and the footer is a compact navigation strip. Explore and the separate reading
> room section were removed from the interface. The backend runs on MongoDB Atlas.
>
> Development startup preflights ports 4000 and 5173 and reports the owning
> PID/command before starting any watcher. Oversized JSON bodies return a
> structured 413 instead of a 500, and CORS no longer advertises a static origin
> to unconfigured clients. QA hardening includes accessible skip-link focus,
> accessible-name fixes, cover fallbacks with reserved proportions, an accessible
> progress slider, valid `robots.txt`, count-neutral metadata, and the
> single-image Docker deployment. The existing visual design, typography, covers,
> poster illustration, dialogs, transcript, video controls, and responsive
> layouts were preserved.

## Monorepo

```text
foxglove-library/
â”œâ”€â”€ client/       React 19 + Vite + Tailwind CSS v4 frontend
â”œâ”€â”€ server/       Express + TypeScript + MongoDB API
â”œâ”€â”€ shared/       Shared Zod schemas and inferred TypeScript types
â”œâ”€â”€ docs/         Project preview
â”œâ”€â”€ DESIGN.md     Full design system and architecture notes
â””â”€â”€ package.json  npm workspaces and root scripts
```

## Run it

```bash
npm install
npm run dev
```

This runs a port preflight, builds the shared package once, then starts the API
and the Vite client. The shared schema package is not put in watch mode by the
default dev command, so a rewrite of `shared/dist` cannot restart the API or
briefly break the proxy. If you are actively editing shared schemas, run
`npm run dev:shared` in a second terminal and restart the API after it rebuilds.

It starts:

- **Client:** http://localhost:5173
- **API:** http://localhost:4000
- **Health check:** http://localhost:4000/api/health
- **Proxied health check:** http://localhost:5173/api/health

The Vite client waits for the API health check before it starts listening, so
opening the app immediately no longer produces a startup proxy error. Vite
proxies `/api` to Express, so the client uses same-origin API paths during
development.

The preflight refuses to start if either port is occupied by an unrelated
process and prints the owning PID and redacted command line. If the port belongs
to a previous Foxglove Library dev session â€” Vite, `tsx watch`, or the
`concurrently` runner from this repository â€” it stops that stale process
automatically and continues. It never stops an unrelated process. Check manually
without starting the app with:

```bash
npm run dev:preflight
```

Open Library requests use bounded per-attempt timeouts with automatic retries so
a slow or temporarily unreachable catalogue is retried before the API returns a
504. Search, work, edition, and author results are cached, and stale cached data
is reused after transient failures.

Stop the existing Foxglove development session before running a full clean build
or test run. Those commands rebuild/clean the shared package, and a running
`tsx watch` can be left waiting after its child crashes even though the Vite
process remains alive.

Vite proxies `/api` to Express, so the client uses same-origin API paths during
development.

Individual commands:

```bash
npm run dev:client     # frontend only
npm run dev:client:wait # frontend after waiting for the API health check
npm run dev:server     # API only
npm run dev:shared     # rebuild shared schemas on change
npm run clean          # remove generated dist folders and tsbuildinfo
npm run build          # clean build shared â†’ server â†’ client
npm test               # client + backend + dev-preflight tests
npm run lint           # client + server lint
npm run migrate:mongo -w @foxglove/server  # one-time SQLite â†’ MongoDB copy
```

The clean step removes only generated `dist` output and client TypeScript build
metadata. It never removes source files, tests, the migration script, the legacy
SQLite file, or environment files.

## Environment

Copy `server/.env.example` to `server/.env` and fill in your Atlas credentials.
`server/.env` is gitignored.

```env
PORT=4000
MONGODB_URI=mongodb+srv://foxglove_app:YOUR_DB_PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB=foxglove_library
DATABASE_PATH=./data/foxglove.sqlite
CORS_ORIGIN=http://localhost:5173
OPEN_LIBRARY_BASE_URL=https://openlibrary.org
OPEN_LIBRARY_CONTACT_EMAIL=
OPEN_LIBRARY_TIMEOUT_MS=8000
CATALOG_CACHE_TTL_MS=300000
```

`MONGODB_URI` and `MONGODB_DB` configure the application database. Use a
database user limited to the required project data; never use the Atlas account
password.

Environment validation rejects unsupported MongoDB URI schemes, missing
hostnames, invalid/reserved database names, and non-Atlas production URIs. In
production, `MONGODB_URI` must use `mongodb+srv://`; configuration errors never
print the URI or credentials.

For least privilege, prefer a database-scoped `readWrite` role on
`foxglove_library` instead of `readWriteAnyDatabase`. Index creation requires the
standard `readWrite` capability.

`DATABASE_PATH` is legacy and used only by the one-time SQLite migration. The
migrated database no longer depends on a local SQLite file.

`OPEN_LIBRARY_CONTACT_EMAIL` is optional. When set, it is included in the
descriptive User-Agent sent to Open Library; no contact details are hardcoded.

### Shared-platform data foundation

Phase 10B adds a separate shared-platform data layer. It is disabled by default
and does not alter the legacy single-reader startup path.

```env
SHARED_PLATFORM=true
SHARED_MONGODB_URI=mongodb+srv://foxglove_shared_app:YOUR_DB_PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
SHARED_MONGODB_DB=foxglove_shared_library
SHARED_PORT=4001
SHARED_CORS_ORIGIN=http://localhost:5173
```

`SHARED_MONGODB_DB` must be exactly `foxglove_shared_library`. The shared runtime
refuses `foxglove_library` and unapproved database names. It never reads or
writes the legacy database.

The database is initialized only through an explicit, confirmation-gated command:

```bash
npm run setup:shared -- --confirm-shared-db
```

On npm 11, use an extra separator if npm warns about an unknown config:
`npm run setup:shared -- -- --confirm-shared-db`.

This creates empty collections and indexes plus a `system_meta` setup marker. It
inserts zero books, progress records, video records, contributions, or audit
events. Application startup validates the setup marker and indexes but
never creates schema, seeds books, repairs setup, or runs migrations. The public
catalogue remains empty until the future contribution approval workflow.

If setup is missing, the shared startup fails with instructions to run the setup
command. The legacy app continues to use `MONGODB_URI` and `MONGODB_DB` when
`SHARED_PLATFORM` is false.

### Production / Render configuration

The recommended deployment is a **single Docker web service** that serves both
the React frontend and the Express API from one container and one URL. This is
also the optional Docker bonus.

#### Build and run the Docker image

```bash
docker build --pull -t foxglove-library:local .
docker run --rm --name foxglove-library-local -p 4199:4199 \
  --env-file server/.env \
  -e NODE_ENV=production \
  -e PORT=4199 \
  -e CORS_ORIGIN="http://localhost:4199" \
  foxglove-library:local
```

Open `http://localhost:4199`. The container serves `client/dist` and `/api`
together. `/api/health` is the health endpoint. `server/.env` is read at runtime
and is never copied into the image.

The image is built in two stages:

1. Node 22 builds `shared`, `server`, and `client`.
2. The runtime image contains production dependencies, the compiled server,
   the shared package, and the built client.

The default Docker command is `node server/dist/index.js`.

#### Deploy the image on Render

Create a **Docker Web Service** from the repository:

- Dockerfile path: `./Dockerfile`
- Render supplies `PORT` automatically.
- Health check path: `/api/health`
- Environment variables:

```env
NODE_ENV=production
MONGODB_URI=mongodb+srv://foxglove_app:YOUR_DB_PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB=foxglove_library
CORS_ORIGIN=https://your-service.onrender.com
OPEN_LIBRARY_BASE_URL=https://openlibrary.org
OPEN_LIBRARY_CONTACT_EMAIL=
```

Add the Render host to MongoDB Atlas Network Access. The frontend is built with
`VITE_API_BASE_URL=/api`, so it calls the same origin and no separate frontend
service is needed.

#### Alternative: two services

A two-service deployment is also supported:

- Node 22 web service for the API, started with
  `npm run start -w @foxglove/server`
- Static site publishing `client/dist`
- Build the client with `VITE_API_BASE_URL=https://your-api.example.com/api`
- Set the API `CORS_ORIGIN` to the exact static-site URL

`VITE_API_PROXY_TARGET` is development-only. Rate limiting and broader security
hardening remain future work. The deployment is a single shared reading log.

### Migrating existing SQLite data

After configuring `MONGODB_URI`, run:

```bash
npm run migrate:mongo -w @foxglove/server
```

The script copies books, reading progress, and the saved video position into
MongoDB, then fills in any missing original challenge books. It is safe to rerun.
`better-sqlite3` is kept as a development dependency only for this legacy copy.

## Frontend

The existing editorial experience is preserved and now reads from MongoDB:

- Announcement bar, sticky navigation, mobile menu, and reading-log CTA.
- Hero with the season introduction and a short film on the right, including
  saved-position restore, pause-save, controls, and visible saving/error feedback.
- Fiction and Non-Fiction spine-first 3D bookshelf with the full backend shelf,
  varied book heights, widths, depths, and leaning, cover-derived spine palettes,
  natural shelf rows, contact shadows, empty compartments, and newly added-book
  reveal.
- Each reading list shows its own finished count (for example, `1 of 3 read`),
  derived from the same backend reading log used by the shelf and progress panel.
- Finished shelf collects every completed book automatically and removes it from
  the Fiction/Non-Fiction compartments, so the book moves to the new section as
  soon as its last page is recorded.
- Books without a verified page count are omitted from the visible shelf and
  season statistics.
- Clicking a book lifts its cover out of the shelf, flips it open, then opens the
  reading-log dialog after 1.5 seconds without colliding with neighbouring books.
- Reading overview with animated ring, category split bars, and live season stats,
  placed below the shelf.
- Compact footer with challenge, shelf, progress, contact, and back-to-top links.
- QA-hardened interactions: focusable skip link, labelled modal sliders,
  cover-error placeholders, count-neutral metadata, valid crawler rules, and
  responsive layouts.
- Branded loading skeleton, retryable connection error, and empty-shelf states.

The backend is the source of truth. The client fetches books on load, adapts the
API contract to the existing UI view model, and saves status/progress before
updating the interface. The old `foxglove-reading-log-v1` localStorage path is no
longer read or written. Video playback position is fetched before native controls
are enabled, then saved on pause, at the end, and best-effort when the page is
hidden or closed.

The Open Library catalogue API remains available on the backend, but the Explore
page and Add to My Shelf interface were removed from the website. The home page
uses hash navigation for the challenge, shelf, progress, and footer sections.

Key paths now live under `client/`:

```text
client/src/
  components/      sections, layout, books, video, dialogs, states
  context/         reading-log and dialog contexts
  data/            season constants and shared navigation items
  hooks/           hash route and active-section helpers
  lib/             Axios API client, book adapter, stats, video progress helpers
  providers/       async reading-log state and dialog controller
client/public/
  covers/          bespoke SVG covers and the catalogue placeholder
  video/           hero.mp4 and its poster frame
```

## Backend

Server structure:

```text
server/src/
  app.ts                  Express app factory for tests and runtime
  index.ts                DB schema/seed initialization, HTTP listen, shutdown
  config/                 validated environment configuration
  controllers/            book request handlers
  database/               MongoDB connection, collections, indexes, seed, mappers
  middleware/             not-found and centralized error handling
  routes/                 health and book routes
  schemas/                server-only validation (environment, external APIs)
  services/               async book/catalogue/video business logic
  scripts/                one-time SQLite â†’ MongoDB migration
  utils/                  API errors and time helpers
server/tests/             Vitest + Supertest + in-memory MongoDB tests
```

### Database

MongoDB stores:

- `books` â€” the six original challenge books plus catalogue-added books, with
  reading state, metadata, timestamps, and an optional `catalogWorkKey` string.
- `video_progress` â€” singleton playback position and timestamp, exposed by the
  video progress API.

Indexes:

- unique `_id` for each book, using the existing slug as the document id.
- unique `sortOrder` to keep the shelf deterministic.
- `{ category: 1, sortOrder: 1 }` for category shelf queries.
- unique partial `catalogWorkKey` for non-null Open Library work keys.

The six original books are seeded with `$setOnInsert`, so initialization never
overwrites existing reading progress. Dynamic books use the same collections and
API.

Collection and index creation is idempotent. There is no SQLite runtime schema or
migration ledger anymore; `better-sqlite3` is used only by the one-time copy
script.

### Health

```http
GET /api/health
```

```json
{
  "data": {
    "status": "ok",
    "database": "connected"
  }
}
```

### Books API

| Method | Endpoint | Body | Description |
|---|---|---|---|
| `GET` | `/api/books` | â€” | All books in shelf order |
| `POST` | `/api/books` | catalogue work and category | Add a verified catalogue book |
| `GET` | `/api/books/:id` | â€” | One book |
| `PUT` | `/api/books/:id` | `{ "isRead": true }` | Mark read or unread |
| `PUT` | `/api/books/:id/progress` | `{ "page": 120 }` | Update page progress |

Book resources return:

```json
{
  "data": {
    "id": "the-hobbit",
    "title": "The Hobbit",
    "author": "J. R. R. Tolkien",
    "category": "fiction",
    "cover": "/covers/the-hobbit.svg",
    "coverTint": "#e3e9dc",
    "blurb": "â€¦",
    "catalogWorkKey": null,
    "publishedYear": 1937,
    "publishedDate": null,
    "publisher": null,
    "isbn10": null,
    "isbn13": null,
    "editionKey": null,
    "language": null,
    "subjects": [],
    "totalPages": 310,
    "currentPage": 0,
    "isRead": false,
    "finishedOn": null,
    "createdAt": "2026-11-24Tâ€¦",
    "updatedAt": "2026-11-24Tâ€¦"
  }
}
```

Reading-state rules:

- Mark read â†’ `currentPage = totalPages`, `isRead = true`, `finishedOn` set once.
- Mark unread â†’ `currentPage = 0`, `isRead = false`, `finishedOn = null`.
- Page progress reaching the final page marks the book read.
- Moving page progress below the final page clears the finished state.
- Repeated identical updates are no-ops and preserve the original finish date.
- Pages outside `0â€¦totalPages`, malformed bodies, and malformed ids are rejected.
- When `totalPages` is `null`, progress updates and mark-read requests are
  rejected with **422 `PAGE_COUNT_UNAVAILABLE`**; the UI explains that Open
  Library has no verified page count for the edition.
- Unknown slugs return **404**; malformed ids return **400**.

Errors remain consistent:

```json
{
  "error": {
    "code": "BOOK_NOT_FOUND",
    "message": "No challenge book exists with id \"not-a-real-book\"."
  }
}
```

### Add a catalogue book

```http
POST /api/books
Content-Type: application/json

{
  "workKey": "/works/OL82563W",
  "category": "Fiction",
  "isbn": "9780747532699",
  "editionKey": "/books/OL123M"
}
```

```json
{
  "data": {
    "id": "lib-4f1câ€¦",
    "title": "Harry Potter and the Philosopher's Stone",
    "author": "J. K. Rowling",
    "category": "fiction",
    "cover": "https://covers.openlibrary.org/b/id/240727-M.jpg",
    "coverTint": "#e8e2d6",
    "blurb": "â€¦",
    "catalogWorkKey": "/works/OL82563W",
    "publishedYear": 1997,
    "publishedDate": "1997-06-26",
    "publisher": "Bloomsbury",
    "isbn10": "0747532699",
    "isbn13": "9780747532699",
    "editionKey": "/books/OL123M",
    "language": "English",
    "subjects": ["Fantasy"],
    "totalPages": 223,
    "currentPage": 0,
    "isRead": false,
    "finishedOn": null,
    "createdAt": "2026-11-24Tâ€¦",
    "updatedAt": "2026-11-24Tâ€¦"
  }
}
```

Add-book rules:

- `workKey` accepts a bare Open Library work ID or a full `/works/OLâ€¦W` key.
- `category` must be exactly `Fiction` or `Nonfiction`.
- `totalPages` is no longer accepted as trusted input. The server resolves the
  page count from the selected Open Library edition; optional `isbn` and
  `editionKey` hints prefer the exact edition shown in the details dialog, so
  the shelf count matches what the reader saw.
- The reading log uses a single progress slider; readers are never asked to type
  a page count.
- When no edition exposes a reliable `number_of_pages`, the book is still added
  with `totalPages: null` rather than inventing a count. Page progress is then
  unavailable until a verified count exists.
- Title, author, cover, description, publication year, publisher, ISBN, edition,
  language, and subjects come from the verified Open Library work and edition,
  never from client-supplied metadata.
- Every book starts unread at page 0 with no finish date.
- New books are appended to the end of the selected category shelf.
- Missing authors, covers, descriptions, or publication years use safe fallbacks:
  â€œUnknown authorâ€, the neutral `/covers/placeholder.svg` cover, a short
  availability note, and `publishedYear: null`.
- Duplicate work keys, ISBN-10/ISBN-13, edition keys, and exact normalized
  title/author matches return **409 `BOOK_ALREADY_EXISTS`** without changing
  existing progress.
- A database-level partial unique index and service checks protect against
  concurrent duplicate additions.

### Video progress API

| Method | Endpoint | Body | Description |
|---|---|---|---|
| `GET` | `/api/video/progress` | â€” | Saved position or zero |
| `PUT` | `/api/video/progress` | `{ "playbackTime": 155 }` | Save position |

Before any save:

```json
{
  "data": {
    "playbackTime": 0,
    "updatedAt": null
  }
}
```

After saving:

```json
{
  "data": {
    "playbackTime": 155,
    "updatedAt": "2026-11-24T21:49:05.123Z"
  }
}
```

Video progress rules:

- `playbackTime` must be a finite, non-negative JSON number.
- Strings, null, negative values, NaN, and Infinity are rejected.
- Saves use a single atomic SQLite upsert.
- The timestamp changes only when the playback position actually changes.
- Progress survives database reopens and server restarts.
- Database failures return a generic 500 response without internal details.

Client playback behaviour:

- The saved position is fetched while the video metadata loads; native controls
  are covered until restoration finishes so playback cannot start from zero first.
- No autoplay. The reader always starts playback explicitly.
- Positions at or beyond the filmâ€™s end restart from zero.
- Pause and end-of-film saves wait for API confirmation before showing success.
- Repeated pause/play events for the same position are deduplicated.
- Saves are serialized so an older request cannot overwrite a newer position.
- Failed loads and saves are reported honestly; a failed save keeps the last
  confirmed backend position.
- `pagehide` and hidden-page saves are best-effort only and are not guaranteed by
  the browser.

### Open Library catalogue API

The catalogue is separate from the six challenge books. Search results are
never inserted into SQLite.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/catalog/search?q=harry+potter&page=1&limit=10` | Search Open Library |
| `GET` | `/api/catalog/book/:key` | Work details and resolved authors |

Search response:

```json
{
  "data": {
    "query": "harry potter",
    "page": 1,
    "pageSize": 10,
    "totalResults": 1234,
    "totalPages": 124,
    "results": [
      {
        "workKey": "/works/OL82563W",
        "title": "Harry Potter and the Philosopher's Stone",
        "authors": ["J. K. Rowling"],
        "publicationYear": 1997,
        "coverId": 240727,
        "coverUrl": "https://covers.openlibrary.org/b/id/240727-M.jpg",
        "isbn": "9780747532699",
        "subjects": ["Fantasy", "Magic", "Wizards"],
        "openLibraryUrl": "https://openlibrary.org/works/OL82563W"
      }
    ]
  }
}
```

Work details:

```json
{
  "data": {
    "workKey": "/works/OL82563W",
    "title": "Harry Potter and the Philosopher's Stone",
    "description": "â€¦",
    "authors": ["J. K. Rowling"],
    "publicationYear": 1997,
    "coverId": 240727,
    "coverUrl": "https://covers.openlibrary.org/b/id/240727-M.jpg",
    "subjects": ["Fantasy", "Magic", "Wizards"],
    "openLibraryUrl": "https://openlibrary.org/works/OL82563W"
  }
}
```

Catalogue rules:

- `q` is required; `page` defaults to `1`; `limit` defaults to `10` and is
  capped at **20**.
- Search uses only `key`, `title`, `author_name`, `author_key`, `cover_i`,
  `first_publish_year`, `isbn`, and `subject`.
- Missing authors, covers, ISBNs, years, and subjects are normalized to empty
  arrays or `null`.
- Work author names are resolved from author references with at most **five**
  lookups per request. Author names supplied by a prior search are reused.
- Search results, work details, and author names are cached in memory with a
  configurable TTL (default five minutes). Identical concurrent requests share
  one in-flight upstream call.
- Requests use an 8-second default upstream timeout, capped at 30 seconds. The
  browser catalogue request waits 35 seconds so it receives the Express
  structured timeout response instead of aborting first.
- CORS allows `GET`, `POST`, `PUT`, and `OPTIONS` for configured origins.
- Upstream timeouts, rate limits, unavailability, and malformed responses retain
  distinct structured error codes for the frontend.
- External timeout â†’ **504**, rate limiting â†’ **503**, upstream/malformed
  response â†’ **502**, unknown work â†’ **404**, invalid/missing work key â†’ **400**.

The server handles invalid JSON, unknown routes, CORS, database errors, and
unexpected errors without exposing stack traces.

## Shared package

`@foxglove/shared` is an npm workspace package built with TypeScript. It currently
exports:

- Health-contract schema.
- Book category, id, resource, and response schemas.
- Add-book request/response schemas and the duplicate-book error schema.
- Book status update and page-progress update schemas.
- Video progress request/response schemas.
- Catalogue search query, normalized book, pagination, search response, work
  key, and work details schemas.
- Shared API error detail, error body, and error response schemas.
- Shared inferred TypeScript types.

Types are inferred from Zod schemas with `z.infer`. Cross-field response
invariants are enforced for book progress/finish state, cover URL presence, and
catalogue pagination metadata. The shared modules import only `zod`; there are no
circular dependencies.

## Technology

**Frontend:** React 19, Vite 6, TypeScript, Tailwind CSS v4, shadcn/Radix, Lucide,
React Hook Form, Zod, Axios, Sonner, Fontsource variable fonts. Vitest + Testing
Library with happy-dom for client tests.

**Backend:** Node.js, Express 5, TypeScript, Zod, MongoDB Node.js driver, Axios,
dotenv, CORS. Vitest + Supertest with `mongodb-memory-server` for tests.

**Database:** MongoDB Atlas, configurable URI/database name, persistent
collections and indexes.

## Tests

```bash
npm test
```

The current suite contains:

- **Client:** 10 test files / 73 tests
- **Server:** 20 test files / 188 tests
- **Preflight:** 4 tests

Server tests use an isolated in-memory MongoDB database, reconnect against the
same test database for persistence checks, and mock Open Library clients/HTTP
responses for catalogue tests. They cover the books API, reading and video
progress, validation and error envelopes, MongoDB persistence, migrations,
static-client serving, Docker-facing health checks, and Open Library search/work
normalization.

Client tests cover API parsing and error handling, book adaptation, per-list and
season statistics, read/unread updates, page progress, the Finished shelf,
books-without-pages filtering, video progress restoration/writing, the cover
preview/reading-log flow, responsive shelf behaviour, accessibility helpers, and
shared contract validation.

## Verification

### Automated

```bash
npm test
npm run lint
npm run build
```

### Manual

1. Install and start the app:

   ```bash
   npm install
   npm run dev
   ```

2. Open `http://localhost:5173`.
3. Confirm the hero video appears on the right and resumes its saved position.
4. Confirm the page order is **Hero ? Shelf ? Progress**.
5. Confirm Fiction, Non-Fiction, and Finished shelves show independent read counts.
6. Click a book and confirm the small lifted cover flips open, then the reading
   log opens after 1.5 seconds.
7. Mark a book read or unread, refresh the page, and confirm the shelf, counts,
   and progress persist.
8. Play/pause the hero video, refresh, and confirm the saved position resumes.
9. Check the mobile layout at a narrow viewport: no horizontal overflow, no
   stray page-edge layers, and the navigation menu remains available.
10. Confirm these endpoints:

    ```text
    GET /api/health ? 200
    GET /api/books  ? 200
    GET /api/does-not-exist ? JSON 404
    GET /covers/placeholder.svg ? 200
    GET /video/hero.mp4 ? 200
    ```

### Docker / production check

```bash
docker build --pull -t foxglove-library:local .
docker run --rm -p 4199:4199 \
  --env-file server/.env \
  -e NODE_ENV=production \
  -e PORT=4199 \
  -e CORS_ORIGIN="http://localhost:4199" \
  foxglove-library:local
```

Open `http://localhost:4199` and repeat the health, shelf, video, and refresh
checks. The same container also serves the API and frontend.

## Known limitations / unfinished work

- This is a single shared reading log. There is no sign-in, account separation,
  or multi-user isolation.
- Explore and the Add to My Shelf interface were removed. The Open Library
  catalogue endpoints remain on the backend but are currently unused by the UI.
- Open Library availability is outside the app's control. Requests retry and
  cache, but a first-time lookup can still fail during an outage.
- Books without a verified edition page count are hidden from the visible shelf
  and statistics rather than displaying a fabricated count.
- Older catalogue-backed shelf records created before exact edition resolution
  may retain their original manually supplied page counts.
- The Render free tier can take 30–60 seconds to wake after inactivity.
- The Docker image is approximately 815 MB and is not published to an external
  registry; Render builds it directly from the Dockerfile.
- No GitHub Actions workflow or automated browser E2E suite is configured.


## API phases

| Phase | Scope | Status |
| --- | --- | --- |
| 2 | Monorepo, Express, SQLite connection, proxy | Complete |
| 3 | SQLite schema, seed, books API | Complete |
| 4 | Video progress API | Complete |
| 5 | Open Library catalogue search/details + cache | Complete |
| 6 | Shared schemas finalized, validation/error hardening | Complete |
| 7 | Dynamic book addition + versioned database migration | Complete |
| 8A | Client reading dashboard integration, live stats, loading/error states | Complete |
| 8B | Video progress restore/save, failure states, responsive player | Complete |
| 8C.1 | Explore page shell, navigation, search/filter UI, catalogue states | Complete |
| 8C.2 | Live catalogue search, subject filters, Load More, errors/retry | Complete |
| DB | Migrate backend and existing data from SQLite to MongoDB Atlas | Complete |
| H | Pre-deployment hardening: CORS, timeouts, clean build, env validation, migration tests | Complete |
| 8C.3 | Catalogue book details modal | Complete |
| 8C.4 | Add a catalogue book to My Shelf | Complete |
| 8C.5 | End-to-end verification and inline search feedback | Complete |
| Pre-8D | My Shelf category carousels and new-book reveal | Complete |
| 8D | Frontend quality assurance, accessibility, and bundle split | Complete |
| 9 | Full application testing, integration audit, and development reliability | Complete |
| 10A | Multi-user public platform architecture and empty-catalogue amendment | Complete |
| 10B | Shared-platform data foundation: contracts, repositories, empty setup, isolation guards | Complete |
| 10C | Return to the single-reader application | Complete |

## Notes

Foxglove Library is fictional. The API is a single shared library reading log.
The current website keeps the Open Library catalogue endpoints available on the
backend, but the Explore page and Add to My Shelf interface have been removed.
The hero film saves playback position through the existing video-progress API;
saves triggered by page hiding or unloading are best-effort and browsers may
cancel them.

### AI-assisted development

This project was developed with the help of an OpenCode AI coding agent
(DeepSeek V4.1 Flash). It assisted with removing the unused authentication layer,
extending the Open Library edition metadata integration, Explore duplicate
filtering, the Finished shelf, development startup reliability, tests, and
documentation.

AI output was reviewed and validated rather than accepted without checking. One
example: the page-count contract was verified with automated server tests and a
live browser flow. For the 332-page Harry Potter edition, the details dialog, the
stored shelf record, and the reading-progress slider all agreed on 332 pages, and
a 333-page update was rejected.

### Verification databases

Two isolated Atlas databases were used during migration verification and remain
intentionally undeleted:

- `foxglove_verification_phase_db` â€” empty verification namespace.
- `foxglove_audit_ui` â€” isolated UI write-test data: six books, The Hobbit marked
  read, Matilda at page 30, and a saved video position.

Neither is used by the application. To remove them later, use the Atlas UI as a
project owner/administrator to open the database and choose **Drop Database**, or
use an administrative `mongosh` session. The application user intentionally does
not perform database deletion.
